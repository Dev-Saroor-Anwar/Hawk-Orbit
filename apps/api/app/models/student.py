from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.constants import (
    COURSE_SUMMARY_MAX_LENGTH,
    COURSE_TITLE_MAX_LENGTH,
    EMAIL_MAX_LENGTH,
    NAME_MAX_LENGTH,
)
from app.database import Base, TimestampMixin, utcnow
from app.models.course import Course


class Student(TimestampMixin, Base):
    """A learner's account on the public website."""

    __tablename__ = "students"
    __table_args__ = (
        # Sign-in looks emails up without regard to capitals.
        Index("ix_students_email_lower", func.lower(text("email"))),
        # Every sign-in and sign-up first clears old sign-ups no parent confirmed.
        Index(
            "ix_students_awaiting_parent",
            "created_at",
            postgresql_where=text("parent_email IS NOT NULL AND parent_confirmed_at IS NULL"),
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(EMAIL_MAX_LENGTH), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(NAME_MAX_LENGTH))
    password_hash: Mapped[str] = mapped_column(String(255))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    # Only for students who were under 18 when they signed up. The account can't be used
    # until the code sent to the parent has been entered; that time is kept as the record
    # of the parent's consent.
    parent_email: Mapped[str | None] = mapped_column(String(EMAIL_MAX_LENGTH), nullable=True)
    parent_confirmed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    parent_code_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    parent_code_expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    parent_code_tries: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    # The website language they used last, for emails nobody asked for on a page.
    language: Mapped[str] = mapped_column(String(5), default="en", server_default="en")
    # When a link sent to ``email`` was opened. Empty until then.
    email_confirmed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    @property
    def awaits_parent(self) -> bool:
        return self.parent_email is not None and self.parent_confirmed_at is None


class Enrollment(TimestampMixin, Base):
    __tablename__ = "enrollments"
    __table_args__ = (UniqueConstraint("student_id", "course_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"), index=True
    )
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id", ondelete="CASCADE"), index=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # When access to a paid course ends. Empty for free courses and lifetime access.
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    student: Mapped[Student] = relationship(lazy="joined")
    course: Mapped[Course] = relationship(lazy="joined")


class LessonProgress(Base):
    """A lesson a student has marked as watched."""

    __tablename__ = "lesson_progress"
    __table_args__ = (UniqueConstraint("student_id", "lesson_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"), index=True
    )
    lesson_id: Mapped[int] = mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"), index=True)
    completed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Certificate(Base):
    """Proof that a student finished a course. The name, title and outcome are copied in, so a
    certificate keeps reading the same if the course is renamed or deleted later."""

    __tablename__ = "certificates"
    __table_args__ = (UniqueConstraint("student_id", "course_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"), index=True
    )
    course_id: Mapped[int | None] = mapped_column(
        ForeignKey("courses.id", ondelete="SET NULL"), nullable=True, index=True
    )
    student_name: Mapped[str] = mapped_column(String(NAME_MAX_LENGTH))
    course_title: Mapped[str] = mapped_column(String(COURSE_TITLE_MAX_LENGTH))
    # What the student learned: the course's outcome, or its summary if it has none.
    course_outcome: Mapped[str] = mapped_column(
        String(COURSE_SUMMARY_MAX_LENGTH), default="", server_default=""
    )
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Payment(TimestampMixin, Base):
    """A Razorpay order for a paid course. A paid order enrols the student."""

    __tablename__ = "payments"
    __table_args__ = (
        # For the admin list, newest first.
        Index("ix_payments_created_at_id", "created_at", "id"),
        # Refund messages from Razorpay name the payment, not the order.
        Index("ix_payments_razorpay_payment_id", "razorpay_payment_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    # Empty once the student's account was deleted. The record itself has to stay, for tax
    # and accounting, so the buyer's name and email are copied in at that moment.
    student_id: Mapped[int | None] = mapped_column(
        ForeignKey("students.id", ondelete="SET NULL"), nullable=True, index=True
    )
    buyer_name: Mapped[str | None] = mapped_column(String(NAME_MAX_LENGTH), nullable=True)
    buyer_email: Mapped[str | None] = mapped_column(String(EMAIL_MAX_LENGTH), nullable=True)
    account_deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    course_id: Mapped[int | None] = mapped_column(
        ForeignKey("courses.id", ondelete="SET NULL"), nullable=True, index=True
    )
    # Copied in, so the record still reads right if the course changes later.
    course_title: Mapped[str] = mapped_column(String(COURSE_TITLE_MAX_LENGTH))
    amount_paise: Mapped[int] = mapped_column(Integer)
    # purchase: first time in the course. renewal: another period after access ended.
    kind: Mapped[str] = mapped_column(String(20), default="purchase", server_default="purchase")
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    razorpay_order_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    razorpay_payment_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    # created: checkout opened. paid: money received and the student enrolled.
    # failed: the last attempt failed (the student can try again on the same order).
    # refunded: all of it returned, from the admin panel or the Razorpay dashboard.
    status: Mapped[str] = mapped_column(String(20), default="created", index=True)
    method: Mapped[str | None] = mapped_column(String(30), nullable=True)
    failure_reason: Mapped[str | None] = mapped_column(String(300), nullable=True)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Money returned so far. A refund made in the Razorpay dashboard can be a part of the
    # price; the payment then stays paid.
    refunded_paise: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    razorpay_refund_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    refunded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
