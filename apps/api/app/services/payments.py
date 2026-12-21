"""Buying paid courses with Razorpay.

The flow: the website asks for an order, opens Razorpay Checkout with it, and sends the
result back to be checked. A paid order enrols the student. Razorpay's webhook does the
same, in case the buyer closes the tab before the website hears back.
"""

import hashlib
import hmac
import json
import logging

import httpx
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import utcnow
from app.models import Enrollment, Payment, Student
from app.schemas.course import CheckoutOut, PaymentConfirmation, PaymentOut
from app.services.courses import get_published_course_by_slug

logger = logging.getLogger(__name__)

RAZORPAY_ORDERS_URL = "https://api.razorpay.com/v1/orders"
RAZORPAY_TIMEOUT_SECONDS = 20


def _signature(secret: str, message: bytes) -> str:
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def _unavailable() -> HTTPException:
    return HTTPException(
        status.HTTP_503_SERVICE_UNAVAILABLE,
        "Online payment isn't available right now. Please contact us to join this course.",
    )


def create_razorpay_order(amount_paise: int, receipt: str, notes: dict[str, str]) -> str:
    """Ask Razorpay for a new order and return its id."""
    settings = get_settings()
    try:
        response = httpx.post(
            RAZORPAY_ORDERS_URL,
            json={"amount": amount_paise, "currency": "INR", "receipt": receipt, "notes": notes},
            auth=(settings.razorpay_key_id, settings.razorpay_key_secret),
            timeout=RAZORPAY_TIMEOUT_SECONDS,
        )
    except httpx.HTTPError:
        logger.exception("Could not reach Razorpay to create an order.")
        raise _unavailable() from None
    if response.is_error:
        logger.error("Razorpay refused the order (%s): %s", response.status_code, response.text)
        raise _unavailable()
    return response.json()["id"]


async def _is_enrolled(session: AsyncSession, student_id: int, course_id: int) -> bool:
    found = await session.scalar(
        select(Enrollment.id).where(
            Enrollment.student_id == student_id, Enrollment.course_id == course_id
        )
    )
    return found is not None


async def start_checkout(session: AsyncSession, student: Student, slug: str) -> CheckoutOut:
    settings = get_settings()
    if not settings.payments_enabled:
        raise _unavailable()
    course = await get_published_course_by_slug(session, slug)
    if course.price_inr <= 0:
        raise HTTPException(status.HTTP_409_CONFLICT, "This course is free. Join it directly.")
    if await _is_enrolled(session, student.id, course.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "You're already enrolled in this course.")

    amount = course.price_inr * 100
    order_id = create_razorpay_order(
        amount,
        receipt=f"course-{course.id}-student-{student.id}",
        notes={"course": course.title[:200], "course_id": str(course.id)},
    )
    session.add(
        Payment(
            student_id=student.id,
            course_id=course.id,
            course_title=course.title,
            amount_paise=amount,
            razorpay_order_id=order_id,
        )
    )
    await session.commit()
    return CheckoutOut(
        key_id=settings.razorpay_key_id,
        order_id=order_id,
        amount_paise=amount,
        currency="INR",
        course_title=course.title,
        student_name=student.name,
        student_email=student.email,
    )


async def _mark_paid(session: AsyncSession, payment: Payment, payment_id: str) -> None:
    """Record the payment and enrol the student. Safe to call twice for the same order."""
    if payment.status != "paid":
        payment.status = "paid"
        payment.razorpay_payment_id = payment_id
        payment.paid_at = utcnow()
    if payment.course_id is not None and not await _is_enrolled(
        session, payment.student_id, payment.course_id
    ):
        session.add(Enrollment(student_id=payment.student_id, course_id=payment.course_id))
    try:
        await session.commit()
    except IntegrityError:
        # The webhook and the browser confirmed the same order at once.
        await session.rollback()


async def confirm_payment(
    session: AsyncSession, student: Student, slug: str, data: PaymentConfirmation
) -> None:
    """Check the signature Razorpay Checkout returned, then enrol the student."""
    settings = get_settings()
    if not settings.payments_enabled:
        raise _unavailable()
    course = await get_published_course_by_slug(session, slug)
    payment = await session.scalar(
        select(Payment).where(Payment.razorpay_order_id == data.razorpay_order_id)
    )
    if payment is None or payment.student_id != student.id or payment.course_id != course.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Payment not found.")
    message = f"{data.razorpay_order_id}|{data.razorpay_payment_id}".encode()
    expected = _signature(settings.razorpay_key_secret, message)
    if not hmac.compare_digest(expected, data.razorpay_signature):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "We couldn't confirm this payment. If money was taken, contact us and "
            "we'll sort it out.",
        )
    await _mark_paid(session, payment, data.razorpay_payment_id)


async def handle_webhook(session: AsyncSession, body: bytes, signature: str | None) -> None:
    """Razorpay's ``payment.captured`` and ``order.paid`` events enrol the buyer."""
    secret = get_settings().razorpay_webhook_secret
    if not secret:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Webhook not set up.")
    if not signature or not hmac.compare_digest(_signature(secret, body), signature):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Bad signature.")
    try:
        event = json.loads(body)
        entity = event["payload"]["payment"]["entity"]
        order_id, payment_id = entity["order_id"], entity["id"]
    except (ValueError, KeyError, TypeError):
        return
    if event.get("event") not in ("payment.captured", "order.paid"):
        return
    payment = await session.scalar(select(Payment).where(Payment.razorpay_order_id == order_id))
    if payment is not None:
        await _mark_paid(session, payment, payment_id)


async def list_payments(session: AsyncSession) -> list[PaymentOut]:
    rows = await session.execute(
        select(Payment, Student)
        .join(Student, Student.id == Payment.student_id)
        .order_by(Payment.created_at.desc())
    )
    return [
        PaymentOut(
            id=payment.id,
            student_name=student.name,
            student_email=student.email,
            course_title=payment.course_title,
            amount_inr=payment.amount_paise / 100,
            status=payment.status,
            razorpay_order_id=payment.razorpay_order_id,
            razorpay_payment_id=payment.razorpay_payment_id,
            created_at=payment.created_at,
            paid_at=payment.paid_at,
        )
        for payment, student in rows
    ]
