"""How long a student can use a course.

Free courses never expire. A paid course gives ``course.access_months`` months from the
day it was bought (0 means for ever). When that ends, lessons and videos lock, but
progress and certificates stay, and the student can renew for ``renewal_price_inr``.
"""

import calendar
from datetime import UTC, datetime, timedelta

from app.constants import RENEW_EARLY_DAYS
from app.database import utcnow
from app.models import Course, Enrollment
from app.schemas.course import AccessOut


def aware(moment: datetime | None) -> datetime | None:
    """SQLite hands datetimes back without a time zone; they are stored in UTC."""
    if moment is not None and moment.tzinfo is None:
        return moment.replace(tzinfo=UTC)
    return moment


def add_months(moment: datetime, months: int) -> datetime:
    """The same day and time ``months`` later, or the month's last day if it is shorter
    (31 October plus 4 months is 28 or 29 February)."""
    month_index = moment.month - 1 + months
    year, month = moment.year + month_index // 12, month_index % 12 + 1
    day = min(moment.day, calendar.monthrange(year, month)[1])
    return moment.replace(year=year, month=month, day=day)


def expires(course: Course) -> bool:
    return course.price_inr > 0 and course.access_months > 0


def access_end(course: Course, start: datetime) -> datetime | None:
    """When access that starts at ``start`` ends, or None if it never does."""
    return add_months(aware(start), course.access_months) if expires(course) else None


def is_active(
    enrollment: Enrollment | None, now: datetime | None = None, course: Course | None = None
) -> bool:
    """Whether the student can watch now. A course made free (or given no time limit)
    after people bought it stops expiring for them too."""
    if enrollment is None:
        return False
    if course is not None and not expires(course):
        return True
    end = aware(enrollment.expires_at)
    return end is None or end > (now or utcnow())


def can_renew(course: Course, enrollment: Enrollment | None, now: datetime | None = None) -> bool:
    """Renewing is open once access has ended, and a few days before."""
    if enrollment is None or enrollment.expires_at is None or not expires(course):
        return False
    now = now or utcnow()
    return aware(enrollment.expires_at) - timedelta(days=RENEW_EARLY_DAYS) <= now


def renew(course: Course, enrollment: Enrollment, now: datetime | None = None) -> None:
    """Add another period, from today or from the current end if that's later."""
    now = now or utcnow()
    current = aware(enrollment.expires_at)
    enrollment.expires_at = access_end(course, max(now, current) if current else now)


def undo_renewal(course: Course, enrollment: Enrollment) -> None:
    """Take back the period a refunded renewal added. If it was bought early, the time
    left from before stays."""
    current = aware(enrollment.expires_at)
    if current is not None:
        enrollment.expires_at = add_months(current, -course.access_months)


def access_out(course: Course, enrollment: Enrollment | None) -> AccessOut:
    now = utcnow()
    return AccessOut(
        expires_at=aware(enrollment.expires_at) if enrollment and expires(course) else None,
        active=is_active(enrollment, now, course),
        can_renew=can_renew(course, enrollment, now),
        renewal_price_inr=course.renewal_price_inr,
        access_months=course.access_months if expires(course) else 0,
    )
