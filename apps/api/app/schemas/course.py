from dataclasses import dataclass
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field

from app.constants import (
    COURSE_ACCESS_MONTHS_DEFAULT,
    COURSE_RENEWAL_PRICE_DEFAULT_INR,
    MIN_PASSWORD_LENGTH,
    NAME_MAX_LENGTH,
)

VideoProvider = Literal["youtube", "vimeo", "drive", "file", "upload"]


@dataclass(frozen=True)
class CourseCategoryInput:
    name: str
    description: str = ""
    sort_order: int = 0


@dataclass(frozen=True)
class CourseInput:
    """A course's details as sent by the admin form, before cleaning."""

    title: str
    category_id: int | None = None
    summary: str = ""
    description: str = ""
    outcome: str = ""
    instructor: str = ""
    level: str = ""
    language: str = ""
    price_inr: int = 0
    is_published: bool = False
    sort_order: int = 0
    access_months: int = COURSE_ACCESS_MONTHS_DEFAULT
    renewal_price_inr: int = COURSE_RENEWAL_PRICE_DEFAULT_INR


@dataclass(frozen=True)
class LessonInput:
    title: str
    video_url: str = ""
    description: str = ""
    duration_minutes: int = 0
    is_preview: bool = False
    is_published: bool = True


class CourseCategoryOut(BaseModel):
    id: int
    name: str
    slug: str
    description: str
    sort_order: int
    course_count: int


class CourseCategoryRef(BaseModel):
    id: int
    name: str
    slug: str


class Video(BaseModel):
    """How to play a lesson's video: in an embedded player, or as a plain video file."""

    provider: VideoProvider
    embed_url: str


class LessonOut(BaseModel):
    """A lesson as the public course page lists it. ``video`` is only filled for previews,
    for enrolled students, and for admins."""

    id: int
    title: str
    description: str
    duration_minutes: int
    is_preview: bool
    video: Video | None = None


class VideoFileOut(BaseModel):
    """A video file uploaded to the site, as the admin panel shows it."""

    name: str
    size_bytes: int


class AdminLessonOut(LessonOut):
    video_url: str
    video_file: VideoFileOut | None
    is_published: bool
    sort_order: int


class CourseOut(BaseModel):
    id: int
    title: str
    slug: str
    summary: str
    instructor: str
    level: str
    language: str
    cover_url: str | None
    price_inr: int
    # Paid courses: months one purchase lasts (0 = no end) and the price to renew.
    access_months: int
    renewal_price_inr: int
    category: CourseCategoryRef | None
    lesson_count: int
    total_minutes: int
    is_published: bool
    sort_order: int
    updated_at: datetime


class CourseDetailOut(CourseOut):
    description: str
    lessons: list[LessonOut]
    # Whether paid courses can be bought online right now (Razorpay keys are set).
    payments_enabled: bool


class AccessOut(BaseModel):
    """How long a student can use a course they joined."""

    # None means no end: a free course, or a paid one without a time limit.
    expires_at: datetime | None
    active: bool
    can_renew: bool
    renewal_price_inr: int
    access_months: int


class AdminCourseDetailOut(CourseOut):
    description: str
    outcome: str
    category_id: int | None
    lessons: list[AdminLessonOut]
    enrollment_count: int
    video_uploads_enabled: bool
    max_video_upload_mb: int


class CourseStudentOut(BaseModel):
    """One enrolled student, for the admin panel."""

    student_id: int
    name: str
    email: str
    enrolled_at: datetime
    expires_at: datetime | None
    lessons_done: int
    completed_at: datetime | None
    certificate_code: str | None


# Students

# The languages of the public website, which student emails are written in too.
SiteLanguage = Literal["en", "hi", "ta", "ml", "kn"]


class StudentSignup(BaseModel):
    name: str = Field(min_length=1, max_length=NAME_MAX_LENGTH)
    email: EmailStr
    password: str = Field(min_length=MIN_PASSWORD_LENGTH, max_length=200)
    under_18: bool
    # Needed when under_18 is true. The code that finishes the sign-up is sent here.
    parent_email: EmailStr | None = None
    language: SiteLanguage = "en"


class ParentCodeNeeded(BaseModel):
    """The answer to a sign-up or sign-in that waits for the parent's code."""

    parent_email: str
    parent_code_token: str


class ParentCodeResend(BaseModel):
    token: str = Field(max_length=1000)
    language: SiteLanguage = "en"


class ParentCodeEntry(BaseModel):
    token: str = Field(max_length=1000)
    code: str = Field(max_length=20)


class StudentLogin(BaseModel):
    email: EmailStr
    password: str
    # The page they sign in on. Emails they get later are written in it.
    language: SiteLanguage | None = None


class ForgotPassword(BaseModel):
    email: EmailStr
    # The language of the email and of the page its link opens.
    language: SiteLanguage = "en"


class ResetPassword(BaseModel):
    token: str = Field(max_length=1000)
    password: str = Field(min_length=MIN_PASSWORD_LENGTH, max_length=200)


class StudentOut(BaseModel):
    id: int
    name: str
    email: str
    # Whether to remind them to open the link that confirms their email address.
    confirm_email: bool


class CertificateOut(BaseModel):
    code: str
    student_name: str
    course_title: str
    course_outcome: str
    course_slug: str | None
    issued_at: datetime


class ProgressOut(BaseModel):
    lessons_done: int
    lesson_count: int
    completed_at: datetime | None
    certificate: CertificateOut | None


class LearnLessonOut(LessonOut):
    is_done: bool


class LearnCourseOut(CourseOut):
    """A course as an enrolled student sees it, with their progress. Videos are only
    included while their access is current."""

    description: str
    lessons: list[LearnLessonOut]
    progress: ProgressOut
    access: AccessOut


class MyCourseOut(BaseModel):
    course: CourseOut
    enrolled_at: datetime
    progress: ProgressOut
    access: AccessOut


class EnrollmentStatusOut(BaseModel):
    enrolled: bool
    progress: ProgressOut | None = None
    access: AccessOut | None = None


class CheckoutOut(BaseModel):
    """What the website needs to open Razorpay Checkout for one course."""

    key_id: str
    kind: Literal["purchase", "renewal"]
    order_id: str
    amount_paise: int
    currency: str
    course_title: str
    student_name: str
    student_email: str


class PaymentConfirmation(BaseModel):
    razorpay_order_id: str = Field(max_length=64)
    razorpay_payment_id: str = Field(max_length=64)
    razorpay_signature: str = Field(max_length=200)


class PaymentOut(BaseModel):
    """A payment, for the admin panel and the buyer's receipts."""

    id: int
    receipt_number: str
    # Empty once the student's account was deleted. The record of the payment stays.
    student_id: int | None
    # Paid after the account was deleted, so nobody got the course: refund it.
    paid_without_account: bool
    student_name: str
    student_email: str
    course_title: str
    course_slug: str | None
    kind: Literal["purchase", "renewal"]
    amount_inr: float
    status: Literal["created", "paid", "failed", "refunded"]
    method: str | None
    failure_reason: str | None
    razorpay_order_id: str
    razorpay_payment_id: str | None
    created_at: datetime
    paid_at: datetime | None
    refunded_at: datetime | None
    # Less than amount_inr while the payment is only partly refunded.
    refunded_inr: float = 0


class PaymentSettingsOut(BaseModel):
    """Whether online payment is set up, for the admin panel."""

    mode: Literal["off", "test", "live"]
    webhook_configured: bool
    key_id_hint: str | None


class PaymentSummaryOut(BaseModel):
    received_inr: float
    refunded_inr: float
    paid_count: int
    refunded_count: int


class RefundRequest(BaseModel):
    # Also take the student out of the course. Their certificate, if any, stays valid.
    remove_access: bool = True


class GrantAccessRequest(BaseModel):
    email: EmailStr


class PaymentCheckOut(BaseModel):
    """The result of asking Razorpay about a student's open orders for a course."""

    enrolled: bool
    status: Literal["none", "pending", "paid", "failed"]
    failure_reason: str | None = None
