"""Buying paid courses with Razorpay.

The flow follows Razorpay's recommended practice: the API creates an order, the website
opens Razorpay Checkout with it, and the result comes back to be checked. A payment
only counts once its signature is valid and Razorpay reports it ``captured`` for the
right order and amount. Then the student is enrolled and emailed a receipt.

A purchase gives the course's access period (four months by default). Once that ends,
the same checkout sells a renewal at the course's renewal price, which adds another
period.

Three routes lead here, so a buyer is never left paid but not enrolled: the browser
reporting back, Razorpay's webhook, and a check of the student's open orders whenever
they look at the course again. Payments for orders this site didn't create (for
example from another site on the same Razorpay account) are ignored.
"""

import asyncio
import csv
import hashlib
import hmac
import io
import json
import logging
from datetime import timedelta
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import Select, delete, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import utcnow
from app.models import Course, Enrollment, Job, Payment, Student
from app.schemas.course import (
    CheckoutOut,
    PaymentCheckOut,
    PaymentConfirmation,
    PaymentOut,
    PaymentSettingsOut,
    PaymentSummaryOut,
)
from app.services import cache, jobs, private_files, razorpay
from app.services.access import access_end, aware, can_renew, is_active, renew, undo_renewal
from app.services.courses import get_course_by_slug, get_published_course_by_slug
from app.services.mailer import send_email

logger = logging.getLogger(__name__)

# Open orders older than this aren't reused, and the student isn't told about them.
OPEN_ORDER_DAYS = 7
# How far back to look for orders that were paid without the website hearing about it.
# Renewing opens 15 days before access ends, and the student may not return until after.
CHECK_ORDER_DAYS = 60
FAILURE_REASON_MAX_LENGTH = 300
PAYMENT_STATUSES = ("created", "paid", "failed", "refunded")


def receipt_number(payment: Payment) -> str:
    return f"HO-R-{payment.id:06d}"


def _signed(secret: str, message: bytes, signature: str) -> bool:
    expected = hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected.encode(), signature.encode())


def _unavailable() -> HTTPException:
    return HTTPException(
        status.HTTP_503_SERVICE_UNAVAILABLE,
        "Online payment isn't available right now. Please try again later or contact us.",
    )


def _require_enabled() -> None:
    if not get_settings().payments_enabled:
        raise _unavailable()


async def _enrollment(session: AsyncSession, student_id: int, course_id: int):
    """The student's place in the course, as it is now, even if it was read before."""
    return await session.scalar(
        select(Enrollment)
        .where(Enrollment.student_id == student_id, Enrollment.course_id == course_id)
        .execution_options(populate_existing=True)
    )


# Checkout


async def _open_payment(
    session: AsyncSession, student: Student, course: Course, amount: int, kind: str
):
    """An unpaid order from the last few days for the same course, kind and price."""
    return await session.scalar(
        select(Payment)
        .where(
            Payment.student_id == student.id,
            Payment.course_id == course.id,
            Payment.amount_paise == amount,
            Payment.kind == kind,
            Payment.status.in_(("created", "failed")),
            Payment.created_at >= utcnow() - timedelta(days=OPEN_ORDER_DAYS),
        )
        .order_by(Payment.created_at.desc())
    )


async def _what_to_sell(session: AsyncSession, student: Student, course: Course) -> tuple[str, int]:
    """Whether the student needs a purchase or a renewal, and its price in paise."""
    enrollment = await _enrollment(session, student.id, course.id)
    if enrollment is None:
        return "purchase", course.price_inr * 100
    if can_renew(course, enrollment) and course.renewal_price_inr > 0:
        return "renewal", course.renewal_price_inr * 100
    raise HTTPException(status.HTTP_409_CONFLICT, "You're already enrolled in this course.")


async def _lock_student(session: AsyncSession, student_id: int) -> None:
    """Until the transaction ends, others who do the same for this student wait."""
    await session.execute(
        select(Student.id).where(Student.id == student_id).with_for_update(key_share=True)
    )


async def start_checkout(session: AsyncSession, student: Student, slug: str) -> CheckoutOut:
    """Create a Razorpay order for a paid course, or reuse the student's open one so a
    second click never leads to paying twice. A student whose access has ended (or ends
    within a few days) is sold a renewal instead."""
    _require_enabled()
    settings = get_settings()
    course = await get_published_course_by_slug(session, slug)
    if course.price_inr <= 0:
        raise HTTPException(status.HTTP_409_CONFLICT, "This course is free. Join it directly.")
    kind, amount = await _what_to_sell(session, student, course)
    payment = await _open_payment(session, student, course, amount, kind)
    if payment is None:
        # Razorpay can take seconds. Others can use the database connection meanwhile.
        await session.commit()
        try:
            order_id = await razorpay.in_thread(
                razorpay.create_order,
                amount,
                f"hawk-orbit-{kind[0]}{course.id}-s{student.id}",
                {"site": "hawk-orbit", "course": course.title[:200], "kind": kind},
            )
        except razorpay.RazorpayError:
            raise _unavailable() from None
        # Meanwhile a second tab may have made an order too, or paid. Both must get the same
        # order, because Razorpay takes one payment for each. Ours is then never used.
        await _lock_student(session, student.id)
        await _what_to_sell(session, student, course)
        payment = await _open_payment(session, student, course, amount, kind)
        if payment is None:
            payment = Payment(
                student_id=student.id,
                course_id=course.id,
                course_title=course.title,
                amount_paise=amount,
                kind=kind,
                razorpay_order_id=order_id,
            )
            session.add(payment)
        await session.commit()
    return CheckoutOut(
        key_id=settings.razorpay_key_id,
        kind=kind,  # type: ignore[arg-type]
        order_id=payment.razorpay_order_id,
        amount_paise=amount,
        currency="INR",
        course_title=course.title,
        student_name=student.name,
        student_email=student.email,
    )


# Recording what Razorpay reports


async def _enroll(session: AsyncSession, payment: Payment) -> None:
    """Give the access a paid order bought: a first period for a new student, or
    another one for a renewal or for someone whose access had ended."""
    if payment.course_id is None:
        return
    course = await session.get(Course, payment.course_id)
    if course is None:
        return
    if payment.student_id is None:
        # The dashboard asks an admin to refund it.
        logger.error("Payment %s was made after the account was deleted.", payment.id)
        return
    # Read afresh and locked, so two payments at once each add their own period.
    enrollment = await session.scalar(
        select(Enrollment)
        .where(
            Enrollment.student_id == payment.student_id,
            Enrollment.course_id == payment.course_id,
        )
        .with_for_update(of=Enrollment)
        .execution_options(populate_existing=True)
    )
    if enrollment is None:
        session.add(
            Enrollment(
                student_id=payment.student_id,
                course_id=payment.course_id,
                expires_at=access_end(course, payment.paid_at or utcnow()),
            )
        )
    elif payment.kind == "renewal" or not is_active(enrollment, course=course):
        renew(course, enrollment)
    else:
        logger.error(
            "Payment %s bought a course the student could already watch. Consider a refund.",
            payment.id,
        )


async def _commit(session: AsyncSession) -> None:
    try:
        await session.commit()
    except IntegrityError:
        # The webhook and the browser recorded the same payment at once.
        await session.rollback()


async def _mark_paid(session: AsyncSession, payment: Payment, payment_id: str, method: str | None):
    """Record the payment and enrol the student. Returns True the first time only."""
    student_id = payment.student_id
    await _lock_student(session, student_id)
    # The webhook and the browser can report one payment at the same moment. Only the
    # first to change the row counts, so a renewal is never added twice.
    result = await session.execute(
        update(Payment)
        .where(Payment.id == payment.id, Payment.status.in_(("created", "failed")))
        .values(
            status="paid",
            razorpay_payment_id=payment_id,
            method=method,
            failure_reason=None,
            paid_at=utcnow(),
        )
        .execution_options(synchronize_session=False)
    )
    newly_paid = result.rowcount == 1
    await session.refresh(payment)
    if newly_paid:
        await _enroll(session, payment)
        # Saved together with the payment, so a receipt is never forgotten or sent twice.
        payload = {"payment_id": payment.id}
        await jobs.add(session, "receipt-email", payload, key=f"receipt {payment.id}")
    await _commit(session)
    if student_id is not None:
        await cache.forget_student(student_id)
    return newly_paid


async def _mark_failed(session: AsyncSession, payment: Payment, reason: str | None) -> None:
    """Note a failed attempt, unless the payment was paid after we last read it."""
    await session.execute(
        update(Payment)
        .where(Payment.id == payment.id, Payment.status.in_(("created", "failed")))
        .values(status="failed", failure_reason=(reason or "")[:FAILURE_REASON_MAX_LENGTH] or None)
        .execution_options(synchronize_session=False)
    )
    await session.commit()


async def _capture(session: AsyncSession, payment: Payment, payment_id: str) -> dict[str, Any]:
    # Others can use the database connection while Razorpay answers.
    await session.commit()
    try:
        return await razorpay.in_thread(razorpay.capture_payment, payment_id, payment.amount_paise)
    except razorpay.RazorpayError:
        # The webhook and the browser can both try this. The second is refused.
        try:
            return await razorpay.in_thread(razorpay.fetch_payment, payment_id)
        except razorpay.RazorpayError:
            return {}


async def _apply(session: AsyncSession, payment: Payment, entity: dict[str, Any]) -> bool:
    """Bring our record in line with a Razorpay payment entity. Returns True if this
    made the payment paid. Captures authorised payments, for accounts set to capture
    manually. Ignores attempts for another order or another amount."""
    if entity.get("order_id") != payment.razorpay_order_id:
        return False
    state = entity.get("status")
    if state in ("authorized", "captured") and entity.get("amount") != payment.amount_paise:
        logger.error("Payment %s has the wrong amount; not enrolling.", entity.get("id"))
        return False
    if state == "authorized":
        entity = await _capture(session, payment, entity["id"])
        state = entity.get("status")
    if state == "captured":
        return await _mark_paid(session, payment, entity["id"], entity.get("method"))
    if state == "failed":
        reason = entity.get("error_description") or "The payment didn't go through."
        await _mark_failed(session, payment, reason)
    return False


async def _payment_for_order(session: AsyncSession, order_id: str) -> Payment | None:
    return await session.scalar(select(Payment).where(Payment.razorpay_order_id == order_id))


async def confirm_payment(
    session: AsyncSession, student: Student, slug: str, data: PaymentConfirmation
) -> None:
    """Check what Razorpay Checkout handed back, then record the payment."""
    _require_enabled()
    # The course may have been hidden while the student was paying.
    course = await get_course_by_slug(session, slug)
    payment = await _payment_for_order(session, data.razorpay_order_id)
    if payment is None or payment.student_id != student.id or payment.course_id != course.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Payment not found.")
    await verify_and_record(session, payment, data)
    # The webhook may have recorded it in the meantime.
    await session.refresh(payment)
    if payment.status != "paid":
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Your payment is still being confirmed. Refresh this page in a minute.",
        )


async def verify_and_record(
    session: AsyncSession, payment: Payment, data: PaymentConfirmation
) -> bool:
    """Check the signature, then ask Razorpay for the payment's real state. If Razorpay
    can't be reached, a valid signature is enough: only Razorpay can make one."""
    secret = get_settings().razorpay_key_secret
    message = f"{data.razorpay_order_id}|{data.razorpay_payment_id}".encode()
    if not _signed(secret, message, data.razorpay_signature):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "We couldn't confirm this payment. If money was taken, contact us and "
            "we'll sort it out.",
        )
    # Others can use the database connection while Razorpay answers.
    await session.commit()
    try:
        entity = await razorpay.in_thread(razorpay.fetch_payment, data.razorpay_payment_id)
    except razorpay.RazorpayError:
        return await _mark_paid(session, payment, data.razorpay_payment_id, None)
    return await _apply(session, payment, entity)


async def _order_attempts(payments: list[Payment]) -> list[list[dict[str, Any]]]:
    """Ask Razorpay about several orders at once, instead of one after the other. An
    order it can't tell us about gets an empty list."""
    # A few at a time, to stay well under Razorpay's own limits.
    turns = asyncio.Semaphore(5)

    async def ask(order_id: str) -> list[dict[str, Any]]:
        async with turns:
            try:
                return await razorpay.in_thread(razorpay.order_payments, order_id)
            except razorpay.RazorpayError:
                return []

    return await asyncio.gather(*(ask(payment.razorpay_order_id) for payment in payments))


async def check_open_orders(
    session: AsyncSession, student: Student, slug: str
) -> tuple[PaymentCheckOut, list[Payment]]:
    """Ask Razorpay about the student's unpaid orders for a course, in case a payment
    went through but the browser never reported back. That includes a student who
    renewed early and can still watch. Returns the result and any payments that became
    paid, for receipts."""
    course = await get_published_course_by_slug(session, slug)
    active = is_active(await _enrollment(session, student.id, course.id), course=course)
    query = (
        select(Payment)
        .where(
            Payment.student_id == student.id,
            Payment.course_id == course.id,
            Payment.created_at >= utcnow() - timedelta(days=CHECK_ORDER_DAYS),
        )
        .order_by(Payment.created_at.desc(), Payment.id.desc())
        .execution_options(populate_existing=True)
    )
    payments = list(await session.scalars(query))
    newly_paid = False
    unpaid = [payment for payment in payments if payment.status in ("created", "failed")]
    if unpaid and get_settings().payments_enabled:
        # Others can use the database connection while Razorpay answers.
        await session.commit()
        for payment, attempts in zip(unpaid, await _order_attempts(unpaid), strict=True):
            # A captured attempt wins over failed ones.
            attempts.sort(key=lambda a: a.get("status") not in ("captured", "authorized"))
            for attempt in attempts:
                if await _apply(session, payment, attempt):
                    newly_paid = True
                    break
        # Razorpay took a while, and the webhook may have changed them.
        payments = list(await session.scalars(query))
        active = is_active(await _enrollment(session, student.id, course.id), course=course)
    if newly_paid:
        return PaymentCheckOut(enrolled=True, status="paid")
    # Nothing new, so say where the student's latest order stands. It may be paid already:
    # the webhook can get there before this check does.
    latest = payments[0] if payments else None
    if latest is not None and latest.status == "paid" and active:
        return PaymentCheckOut(enrolled=True, status="paid")
    recent = utcnow() - timedelta(days=OPEN_ORDER_DAYS)
    if latest is None or aware(latest.created_at) < recent:
        return PaymentCheckOut(enrolled=active, status="none")
    if latest.status == "failed":
        reason = latest.failure_reason
        return PaymentCheckOut(enrolled=active, status="failed", failure_reason=reason)
    if latest.status == "created":
        return PaymentCheckOut(enrolled=active, status="pending")
    return PaymentCheckOut(enrolled=active, status="none")


async def handle_callback(session: AsyncSession, form: dict[str, str]) -> bool:
    """Record a payment from Razorpay's redirect, used by in-app browsers. Returns
    whether the payment is paid."""
    _require_enabled()
    order_id = form.get("razorpay_order_id", "")
    payment = await _payment_for_order(session, order_id) if order_id else None
    if payment is None:
        # A failed attempt sends error[metadata] holding the order id.
        try:
            metadata = json.loads(form.get("error[metadata]", "") or "{}")
            failed = await _payment_for_order(session, metadata.get("order_id", ""))
        except (ValueError, AttributeError):
            failed = None
        if failed is not None:
            await _mark_failed(session, failed, form.get("error[description]"))
        return False
    data = PaymentConfirmation(
        razorpay_order_id=order_id,
        razorpay_payment_id=form.get("razorpay_payment_id", ""),
        razorpay_signature=form.get("razorpay_signature", ""),
    )
    try:
        await verify_and_record(session, payment, data)
    except HTTPException:
        return False
    await session.refresh(payment)
    return payment.status == "paid"


async def handle_webhook(session: AsyncSession, body: bytes, signature: str | None) -> None:
    """Razorpay's webhook. Handles payment.captured, payment.authorized, payment.failed,
    order.paid and refund.processed."""
    secret = get_settings().razorpay_webhook_secret
    if not secret:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Webhook not set up.")
    if not signature or not _signed(secret, body, signature):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Bad signature.")
    try:
        event = json.loads(body)
        name = event["event"]
        payload = event["payload"]
    except (ValueError, KeyError, TypeError):
        return

    if name.startswith("refund."):
        if name == "refund.processed":
            await _refund_reported(session, payload)
        return

    if name not in ("payment.captured", "payment.authorized", "payment.failed", "order.paid"):
        return
    entity = (payload.get("payment") or {}).get("entity") or {}
    payment = await _payment_for_order(session, entity.get("order_id") or "")
    if payment is not None:
        await _apply(session, payment, entity)


# Receipts


async def email_receipt(session: AsyncSession, payment_id: int, key: str) -> bool:
    """Email the buyer a receipt."""
    payment = await session.get(Payment, payment_id)
    if payment is None or payment.student_id is None:
        return True
    student = await session.get(Student, payment.student_id)
    if student is None:
        return True
    enrollment = (
        await _enrollment(session, payment.student_id, payment.course_id)
        if payment.course_id is not None
        else None
    )
    site = get_settings().site_url.rstrip("/")
    number = receipt_number(payment)
    course = payment.course_title
    thanks = (
        f"Thank you for renewing {course}. Your payment was received and your access is back on."
        if payment.kind == "renewal"
        else f"Thank you for buying {course} from Hawk Orbit. Your payment was received "
        f"and you can start learning straight away."
    )
    expires_at = enrollment.expires_at if enrollment else None
    until = f"Access until: {expires_at:%d %B %Y}\n" if expires_at else ""
    body = (
        f"Hello {student.name},\n\n"
        f"{thanks}\n\n"
        f"Receipt: {number}\n"
        f"Course: {course}\n"
        f"Amount paid: Rs. {payment.amount_paise / 100:,.2f}\n"
        f"Date: {payment.paid_at or utcnow():%d %B %Y}\n"
        f"{until}\n"
        f"Your courses: {site}/account\n"
        f"Your receipt: {site}/account/receipts/{payment.id}\n\n"
        f"If anything looks wrong, reply to this email.\n\nHawk Orbit"
    )
    return await asyncio.to_thread(
        send_email,
        to=student.email,
        subject=f"Your Hawk Orbit receipt {number}",
        body=body,
        reply_to=get_settings().applications_email or None,
        idempotency_key=key,
    )


# Listing


def _returned(payment: Payment) -> int:
    # A version before partial refunds existed marks a payment refunded without the amount.
    return payment.amount_paise if payment.status == "refunded" else payment.refunded_paise


def _paid_without_account(payment: Payment) -> bool:
    return (
        payment.status == "paid"
        and payment.account_deleted_at is not None
        and payment.paid_at is not None
        and aware(payment.paid_at) > aware(payment.account_deleted_at)
    )


def payment_out(payment: Payment, student: Student | None, course_slug: str | None) -> PaymentOut:
    return PaymentOut(
        id=payment.id,
        receipt_number=receipt_number(payment),
        student_id=payment.student_id,
        paid_without_account=_paid_without_account(payment),
        student_name=student.name if student else payment.buyer_name or "Deleted account",
        student_email=student.email if student else payment.buyer_email or "",
        course_title=payment.course_title,
        course_slug=course_slug,
        kind=payment.kind,  # type: ignore[arg-type]
        amount_inr=payment.amount_paise / 100,
        status=payment.status,  # type: ignore[arg-type]
        method=payment.method,
        failure_reason=payment.failure_reason,
        razorpay_order_id=payment.razorpay_order_id,
        razorpay_payment_id=payment.razorpay_payment_id,
        created_at=payment.created_at,
        paid_at=payment.paid_at,
        refunded_at=payment.refunded_at,
        refunded_inr=_returned(payment) / 100,
    )


def _payments_query():
    return (
        select(Payment, Student, Course.slug)
        .outerjoin(Student, Student.id == Payment.student_id)
        .outerjoin(Course, Course.id == Payment.course_id)
        .order_by(Payment.created_at.desc(), Payment.id.desc())
    )


def _filtered(
    query: Select, status_filter: str | None, course_id: int | None, search: str | None
) -> Select:
    if status_filter:
        if status_filter not in PAYMENT_STATUSES:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Unknown status.")
        query = query.where(Payment.status == status_filter)
    if course_id is not None:
        query = query.where(Payment.course_id == course_id)
    if search and search.strip():
        term = f"%{search.strip().lower()}%"
        query = query.where(
            func.lower(Student.name).like(term)
            | func.lower(Student.email).like(term)
            | func.lower(Payment.buyer_name).like(term)
            | func.lower(Payment.buyer_email).like(term)
            | func.lower(Payment.razorpay_payment_id).like(term)
            | func.lower(Payment.razorpay_order_id).like(term)
        )
    return query


async def count_payments(
    session: AsyncSession,
    status_filter: str | None = None,
    course_id: int | None = None,
    search: str | None = None,
) -> int:
    query = select(func.count(Payment.id)).outerjoin(Student, Student.id == Payment.student_id)
    return await session.scalar(_filtered(query, status_filter, course_id, search)) or 0


async def list_payments(
    session: AsyncSession,
    status_filter: str | None = None,
    course_id: int | None = None,
    search: str | None = None,
    limit: int | None = None,
    offset: int = 0,
) -> list[PaymentOut]:
    query = _filtered(_payments_query(), status_filter, course_id, search)
    rows = await session.execute(query.limit(limit).offset(offset))
    return [payment_out(payment, student, slug) for payment, student, slug in rows]


def _csv_text(value: str) -> str:
    """Keeps a spreadsheet from running what someone typed as their name as a formula."""
    return f"'{value}" if value.startswith(("=", "+", "-", "@", "\t", "\r")) else value


async def payments_csv(session: AsyncSession, **filters) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "Receipt",
            "Date",
            "Status",
            "Type",
            "Student",
            "Email",
            "Course",
            "Amount (INR)",
            "Method",
            "Razorpay payment",
            "Razorpay order",
            "Refunded on",
            "Refunded (INR)",
        ]
    )
    for p in await list_payments(session, **filters):
        writer.writerow(
            [
                p.receipt_number,
                (p.paid_at or p.created_at).strftime("%Y-%m-%d %H:%M"),
                p.status,
                p.kind,
                _csv_text(p.student_name),
                _csv_text(p.student_email),
                _csv_text(p.course_title),
                f"{p.amount_inr:.2f}",
                p.method or "",
                p.razorpay_payment_id or "",
                p.razorpay_order_id,
                p.refunded_at.strftime("%Y-%m-%d") if p.refunded_at else "",
                f"{p.refunded_inr:.2f}" if p.refunded_inr else "",
            ]
        )
    return buffer.getvalue()


async def export_later(
    session: AsyncSession, filters: dict[str, Any], *, admin_id: int, key: str | None
) -> Job:
    """Make the CSV file in a background job."""
    private_files.require()
    job_id, _ = await jobs.add(
        session,
        "payments-export",
        filters,
        key=f"export {admin_id} {key}" if key else None,
        admin_id=admin_id,
    )
    await session.commit()
    return await jobs.get_job(session, job_id)


async def payment_summary(session: AsyncSession) -> PaymentSummaryOut:
    rows = dict(
        (state, (count, total, returned))
        for state, count, total, returned in await session.execute(
            select(
                Payment.status,
                func.count(),
                func.coalesce(func.sum(Payment.amount_paise), 0),
                func.coalesce(func.sum(Payment.refunded_paise), 0),
            )
            .where(Payment.status.in_(("paid", "refunded")))
            .group_by(Payment.status)
        )
    )
    # Some of a payment that is still paid can have been returned.
    paid_count, paid_total, returned = rows.get("paid", (0, 0, 0))
    refunded_count, refunded_total, _ = rows.get("refunded", (0, 0, 0))
    return PaymentSummaryOut(
        received_inr=(paid_total - returned) / 100,
        refunded_inr=(refunded_total + returned) / 100,
        paid_count=paid_count,
        refunded_count=refunded_count,
    )


def payment_settings() -> PaymentSettingsOut:
    settings = get_settings()
    key = settings.razorpay_key_id
    return PaymentSettingsOut(
        mode=settings.payments_mode,  # type: ignore[arg-type]
        webhook_configured=bool(settings.razorpay_webhook_secret),
        key_id_hint=f"{key[:9]}…{key[-4:]}" if settings.payments_enabled else None,
    )


async def payments_of(session: AsyncSession, student_id: int) -> list[PaymentOut]:
    """Every order of one student, for the admin panel."""
    rows = await session.execute(_payments_query().where(Payment.student_id == student_id))
    return [payment_out(payment, student, slug) for payment, student, slug in rows]


async def student_payments(session: AsyncSession, student: Student) -> list[PaymentOut]:
    """The student's own completed purchases, for receipts."""
    rows = await session.execute(
        _payments_query().where(
            Payment.student_id == student.id, Payment.status.in_(("paid", "refunded"))
        )
    )
    return [payment_out(payment, s, slug) for payment, s, slug in rows]


async def student_receipt(session: AsyncSession, student: Student, payment_id: int) -> PaymentOut:
    row = (
        await session.execute(
            _payments_query().where(
                Payment.id == payment_id,
                Payment.student_id == student.id,
                Payment.status.in_(("paid", "refunded")),
            )
        )
    ).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Receipt not found.")
    payment, owner, slug = row
    return payment_out(payment, owner, slug)


# Refunds


async def _take_access(session: AsyncSession, payment: Payment) -> None:
    """Take back what a refunded payment bought."""
    if payment.course_id is None:
        return
    if payment.kind != "renewal":
        await session.execute(
            delete(Enrollment).where(
                Enrollment.student_id == payment.student_id,
                Enrollment.course_id == payment.course_id,
            )
        )
        return
    # They keep their place in the course and any time bought before, but lose the time
    # this renewal added.
    enrollment = await session.scalar(
        select(Enrollment)
        .where(
            Enrollment.student_id == payment.student_id,
            Enrollment.course_id == payment.course_id,
        )
        .with_for_update(of=Enrollment)
        .execution_options(populate_existing=True)
    )
    course = await session.get(Course, payment.course_id)
    if enrollment is not None and course is not None:
        undo_renewal(course, enrollment)


async def _record_refund(
    session: AsyncSession,
    payment: Payment,
    returned: int,
    refund_id: str | None,
    remove_access: bool,
) -> None:
    """Note that ``returned`` paise of the payment went back in all. Once that is
    everything, the payment is refunded. The admin panel and the webhook both report a
    refund, in either order, so only the first to come changes anything."""
    # Read afresh and locked, so the two can't both take access away.
    await session.refresh(payment, with_for_update=True)
    returned = min(returned, payment.amount_paise)
    if payment.status == "paid" and returned > payment.refunded_paise:
        payment.refunded_paise = returned
        payment.razorpay_refund_id = refund_id
        payment.refunded_at = utcnow()
        if returned == payment.amount_paise:
            payment.status = "refunded"
            if remove_access:
                await _take_access(session, payment)
    await session.commit()
    if payment.student_id is not None:
        await cache.forget_student(payment.student_id)


async def _refund_reported(session: AsyncSession, payload: dict[str, Any]) -> None:
    """A refund from Razorpay's webhook, made here or in the Razorpay dashboard. A full
    one ends the student's access, unless the admin chose here to let them keep it."""
    entity = (payload.get("refund") or {}).get("entity") or {}
    if not entity.get("payment_id"):
        return
    payment = await session.scalar(
        select(Payment).where(Payment.razorpay_payment_id == entity["payment_id"])
    )
    if payment is None:
        return
    # All refunds of the payment together, so one reported twice counts once.
    paid = (payload.get("payment") or {}).get("entity") or {}
    if "amount_refunded" not in paid:
        await session.commit()
        try:
            paid = await razorpay.in_thread(razorpay.fetch_payment, entity["payment_id"])
        except razorpay.RazorpayError:
            # Razorpay sends the message again later.
            raise _unavailable() from None
    notes = entity.get("notes")
    keep = isinstance(notes, dict) and notes.get("access") == "keep"
    await _record_refund(
        session, payment, paid.get("amount_refunded") or 0, entity.get("id"), not keep
    )


async def refund(session: AsyncSession, payment_id: int, remove_access: bool) -> PaymentOut:
    """Refund a paid course through Razorpay, all that hasn't been returned yet, and
    optionally take the student out of the course. Certificates already issued stay valid."""
    _require_enabled()
    payment = await session.get(Payment, payment_id)
    if payment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Payment not found.")
    if payment.status != "paid" or not payment.razorpay_payment_id:
        raise HTTPException(status.HTTP_409_CONFLICT, "Only paid payments can be refunded.")
    # Others can use the database connection while Razorpay answers.
    await session.commit()
    try:
        result = await razorpay.in_thread(
            razorpay.refund_payment,
            payment.razorpay_payment_id,
            payment.amount_paise - payment.refunded_paise,
            {"access": "remove" if remove_access else "keep"},
        )
    except razorpay.RazorpayError as error:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, f"Razorpay didn't make the refund: {error}"
        ) from None
    await _record_refund(session, payment, payment.amount_paise, result.get("id"), remove_access)
    row = (await session.execute(_payments_query().where(Payment.id == payment.id))).first()
    return payment_out(*row)
