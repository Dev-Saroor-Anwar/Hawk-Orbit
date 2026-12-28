from typing import Annotated
from urllib.parse import urlencode

from fastapi import APIRouter, Header, Query, Request, status
from fastapi.responses import RedirectResponse, Response

from app.config import get_settings
from app.constants import CHECKOUT_LIMIT, EXPORT_LIMIT, PAYMENT_CHECK_LIMIT, TOTAL_HEADER
from app.dependencies import (
    CurrentAdmin,
    CurrentStudent,
    IdempotencyKey,
    PageLimit,
    PageOffset,
    SessionDep,
    admin_limit,
    student_limit,
)
from app.routes.jobs import job_out
from app.schemas.course import (
    CheckoutOut,
    LearnCourseOut,
    PaymentCheckOut,
    PaymentConfirmation,
    PaymentOut,
    PaymentSettingsOut,
    PaymentSummaryOut,
    RefundRequest,
)
from app.schemas.job import JobOut
from app.services import activity
from app.services import learning as learning_service
from app.services import payments as payment_service

router = APIRouter(prefix="/payments", tags=["payments"])
learn_router = APIRouter(prefix="/learn", tags=["payments"])
admin_router = APIRouter(prefix="/admin/payments", tags=["admin: payments"])


# Buyers


@learn_router.post(
    "/courses/{slug}/checkout",
    response_model=CheckoutOut,
    dependencies=[student_limit("checkout", CHECKOUT_LIMIT)],
)
async def start_checkout(slug: str, student: CurrentStudent, session: SessionDep) -> CheckoutOut:
    """Create (or reuse) a Razorpay order for a paid course, to open Checkout with."""
    return await payment_service.start_checkout(session, student, slug)


@learn_router.post("/courses/{slug}/payment", response_model=LearnCourseOut)
async def confirm_payment(
    slug: str,
    body: PaymentConfirmation,
    student: CurrentStudent,
    session: SessionDep,
) -> LearnCourseOut:
    """Check what Razorpay Checkout returned, enrol the student and email a receipt."""
    await payment_service.confirm_payment(session, student, slug, body)
    return await learning_service.learn_course(session, student, slug)


@learn_router.post(
    "/courses/{slug}/payment/check",
    response_model=PaymentCheckOut,
    dependencies=[student_limit("payment check", PAYMENT_CHECK_LIMIT)],
)
async def check_payment(slug: str, student: CurrentStudent, session: SessionDep) -> PaymentCheckOut:
    """Ask Razorpay whether an open order of this student's was paid after all, for
    when the browser closed before reporting back."""
    return await payment_service.check_open_orders(session, student, slug)


@learn_router.get("/payments", response_model=list[PaymentOut])
async def my_payments(student: CurrentStudent, session: SessionDep) -> list[PaymentOut]:
    """The student's purchases, for their receipts."""
    return await payment_service.student_payments(session, student)


@learn_router.get("/payments/{payment_id}", response_model=PaymentOut)
async def my_receipt(payment_id: int, student: CurrentStudent, session: SessionDep) -> PaymentOut:
    return await payment_service.student_receipt(session, student, payment_id)


def _safe_next(value: str) -> str:
    return value if value.startswith("/") and not value.startswith("//") else "/account"


@router.post("/razorpay/callback")
async def razorpay_callback(
    request: Request,
    session: SessionDep,
    next: Annotated[str, Query(max_length=300)] = "/account",
) -> RedirectResponse:
    """Where Razorpay sends buyers who pay from in-app browsers (Instagram, Facebook),
    which can't show Checkout as a pop-up. Records the payment and sends them back to
    the website, with ``?payment=failed`` if it didn't go through."""
    form = {key: str(value) for key, value in (await request.form()).items()}
    paid = await payment_service.handle_callback(session, form)
    target = get_settings().site_url.rstrip("/") + _safe_next(next)
    if not paid:
        target += ("&" if "?" in target else "?") + urlencode({"payment": "failed"})
    return RedirectResponse(target, status_code=status.HTTP_303_SEE_OTHER)


@router.post("/razorpay/webhook", status_code=status.HTTP_204_NO_CONTENT)
async def razorpay_webhook(
    request: Request,
    session: SessionDep,
    x_razorpay_signature: Annotated[str | None, Header()] = None,
) -> None:
    """Razorpay calls this about payments and refunds. In the Razorpay dashboard, under
    Webhooks, add this address with the payment.captured, payment.failed, order.paid
    and refund.processed events, and put its secret in RAZORPAY_WEBHOOK_SECRET."""
    await payment_service.handle_webhook(session, await request.body(), x_razorpay_signature)


# Admin


@admin_router.get("/settings", response_model=PaymentSettingsOut)
async def payment_settings(_: CurrentAdmin) -> PaymentSettingsOut:
    """Whether Razorpay is set up, and in test or live mode."""
    return payment_service.payment_settings()


@admin_router.get("/summary", response_model=PaymentSummaryOut)
async def payment_summary(session: SessionDep, _: CurrentAdmin) -> PaymentSummaryOut:
    return await payment_service.payment_summary(session)


@admin_router.get("", response_model=list[PaymentOut])
async def list_payments(
    session: SessionDep,
    response: Response,
    _: CurrentAdmin,
    status_filter: Annotated[str | None, Query(alias="status")] = None,
    course_id: int | None = None,
    q: Annotated[str | None, Query(max_length=120)] = None,
    limit: PageLimit = None,
    offset: PageOffset = 0,
) -> list[PaymentOut]:
    """Course payments, newest first. Filter by status, course, or a search of the
    student's name or email and the Razorpay ids. With ``limit``, one page of them, and
    how many match in the X-Total-Count header."""
    filters = {"status_filter": status_filter, "course_id": course_id, "search": q}
    if limit is not None:
        total = await payment_service.count_payments(session, **filters)
        response.headers[TOTAL_HEADER] = str(total)
    return await payment_service.list_payments(session, **filters, limit=limit, offset=offset)


@admin_router.get("/export.csv", dependencies=[admin_limit("export", EXPORT_LIMIT)])
async def export_payments(
    session: SessionDep,
    _: CurrentAdmin,
    status_filter: Annotated[str | None, Query(alias="status")] = None,
    course_id: int | None = None,
    q: Annotated[str | None, Query(max_length=120)] = None,
) -> Response:
    """The same list as a spreadsheet file."""
    text = await payment_service.payments_csv(
        session, status_filter=status_filter, course_id=course_id, search=q
    )
    return Response(
        "\ufeff" + text,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="hawk-orbit-payments.csv"'},
    )


@admin_router.post(
    "/export",
    response_model=JobOut,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[admin_limit("export", EXPORT_LIMIT)],
)
async def export_payments_later(
    session: SessionDep,
    admin: CurrentAdmin,
    status_filter: Annotated[str | None, Query(alias="status")] = None,
    course_id: int | None = None,
    q: Annotated[str | None, Query(max_length=120)] = None,
    idempotency_key: IdempotencyKey = None,
) -> JobOut:
    """Make the same file in the background. Answers at once with a job; when it is done,
    the file is at /admin/jobs/{id}/file."""
    filters = {"status_filter": status_filter, "course_id": course_id, "search": q}
    job = await payment_service.export_later(
        session, filters, admin_id=admin.id, key=idempotency_key
    )
    return job_out(job)


@admin_router.post("/{payment_id}/refund", response_model=PaymentOut)
async def refund_payment(
    payment_id: int, body: RefundRequest, request: Request, session: SessionDep, _: CurrentAdmin
) -> PaymentOut:
    """Refund a payment in full through Razorpay. With ``remove_access`` the student is
    also taken out of the course."""
    payment = await payment_service.refund(session, payment_id, body.remove_access)
    access = "access removed" if body.remove_access else "access kept"
    activity.add_detail(
        request, f"Rs. {payment.amount_inr:,.2f} for {payment.course_title}, {access}"
    )
    return payment
