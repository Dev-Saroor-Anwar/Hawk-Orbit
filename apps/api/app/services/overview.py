"""The numbers on the admin panel's first page."""

from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.constants import APPLICATION_KEEP_DAYS, RENEW_EARLY_DAYS
from app.database import utcnow
from app.models import (
    AdminUser,
    Application,
    Course,
    Enrollment,
    GalleryPhoto,
    Job,
    PageView,
    Payment,
    Student,
)
from app.schemas.overview import Change, OverviewOut, PeopleOverview, RecentStudent
from app.services import payments
from app.services.jobs import KINDS

PERIOD = timedelta(days=30)
RECENT = 5


async def _change(session: AsyncSession, value, when, *where) -> Change:
    """``value`` over the last 30 days and the 30 before, going by the ``when`` column."""
    start = utcnow() - PERIOD
    now, before = (
        await session.execute(
            select(
                func.coalesce(value.filter(when >= start), 0),
                func.coalesce(value.filter(when < start), 0),
            ).where(when >= start - PERIOD, *where)
        )
    ).one()
    return Change(now=now, before=before)


async def _count(session: AsyncSession, column, *where) -> int:
    return await session.scalar(select(func.count(column)).where(*where)) or 0


async def _people(session: AsyncSession, now: datetime) -> PeopleOverview:
    settings = get_settings()
    received = await _change(
        session,
        func.sum(Payment.amount_paise - Payment.refunded_paise),
        Payment.paid_at,
        Payment.status == "paid",
    )
    ends_from = func.coalesce(Application.ended_at, Application.created_at)
    newest = await session.scalars(
        select(Student).order_by(Student.created_at.desc(), Student.id.desc()).limit(RECENT)
    )
    return PeopleOverview(
        received_inr=Change(now=received.now / 100, before=received.before / 100),
        new_students=await _change(session, func.count(Student.id), Student.created_at),
        courses_joined=await _change(session, func.count(Enrollment.id), Enrollment.created_at),
        student_count=await _count(session, Student.id),
        unread_applications=await _count(session, Application.id, Application.is_read.is_(False)),
        applications_ending=await _count(
            session,
            Application.id,
            Application.is_kept.is_(False),
            ends_from < now + PERIOD - timedelta(days=APPLICATION_KEEP_DAYS),
        ),
        access_ending=await session.scalar(
            select(func.count(Enrollment.id))
            .join(Course, Course.id == Enrollment.course_id)
            .where(
                Enrollment.expires_at > now,
                Enrollment.expires_at <= now + timedelta(days=RENEW_EARLY_DAYS),
                Course.price_inr > 0,
                Course.access_months > 0,
            )
        )
        or 0,
        payments_without_account=await _count(
            session,
            Payment.id,
            Payment.status == "paid",
            Payment.paid_at > Payment.account_deleted_at,
        ),
        payments_mode=settings.payments_mode,
        email_ready=settings.email_enabled,
        recent_payments=await payments.list_payments(session, "paid", limit=RECENT),
        recent_students=[
            RecentStudent(id=student.id, name=student.name, joined_at=student.created_at)
            for student in newest
        ],
    )


async def get_overview(
    session: AsyncSession, admin: AdminUser, *, with_people: bool, job_kinds: tuple[str, ...]
) -> OverviewOut:
    now = utcnow()
    return OverviewOut(
        visitors=await _change(
            session, func.count(func.distinct(PageView.visitor)), PageView.viewed_at
        ),
        published_courses=await _count(session, Course.id, Course.is_published.is_(True)),
        hidden_courses=await _count(session, Course.id, Course.is_published.is_(False)),
        photo_count=await _count(session, GalleryPhoto.id),
        failed_jobs=await _count(
            session,
            Job.id,
            Job.status == "failed",
            Job.kind.in_(tuple(KINDS) if with_people else job_kinds),
        ),
        two_step_enabled=admin.two_step_enabled,
        people=await _people(session, now) if with_people else None,
    )
