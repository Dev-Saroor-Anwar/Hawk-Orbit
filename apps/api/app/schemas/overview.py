from datetime import datetime

from pydantic import BaseModel

from app.schemas.course import PaymentOut


class Change(BaseModel):
    """A count over the last 30 days, and over the 30 days before those."""

    now: float
    before: float


class RecentStudent(BaseModel):
    id: int
    name: str
    joined_at: datetime


class PeopleOverview(BaseModel):
    """The part that owners and managers see."""

    received_inr: Change
    new_students: Change
    courses_joined: Change
    student_count: int
    unread_applications: int
    # Applications that are deleted by themselves within 30 days, unless they are kept.
    applications_ending: int
    # Access to paid courses that ends within 15 days.
    access_ending: int
    # Money that came in after the student had deleted their account.
    payments_without_account: int
    payments_mode: str
    email_ready: bool
    recent_payments: list[PaymentOut]
    recent_students: list[RecentStudent]


class OverviewOut(BaseModel):
    visitors: Change
    published_courses: int
    hidden_courses: int
    photo_count: int
    failed_jobs: int
    two_step_enabled: bool
    people: PeopleOverview | None
