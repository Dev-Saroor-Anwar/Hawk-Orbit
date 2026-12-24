from sqlalchemy import BigInteger, Boolean, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.constants import (
    CATEGORY_NAME_MAX_LENGTH,
    CATEGORY_SLUG_MAX_LENGTH,
    COURSE_ACCESS_MONTHS_DEFAULT,
    COURSE_LANGUAGE_MAX_LENGTH,
    COURSE_LEVEL_MAX_LENGTH,
    COURSE_OUTCOME_MAX_LENGTH,
    COURSE_RENEWAL_PRICE_DEFAULT_INR,
    COURSE_SLUG_MAX_LENGTH,
    COURSE_SUMMARY_MAX_LENGTH,
    COURSE_TITLE_MAX_LENGTH,
    FILE_PATH_MAX_LENGTH,
    LESSON_TITLE_MAX_LENGTH,
    LESSON_VIDEO_NAME_MAX_LENGTH,
    NAME_MAX_LENGTH,
    VIDEO_URL_MAX_LENGTH,
)
from app.database import Base, TimestampMixin


class CourseCategory(TimestampMixin, Base):
    __tablename__ = "course_categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(CATEGORY_NAME_MAX_LENGTH), unique=True)
    slug: Mapped[str] = mapped_column(String(CATEGORY_SLUG_MAX_LENGTH), unique=True, index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    courses: Mapped[list["Course"]] = relationship(back_populates="category")


class Course(TimestampMixin, Base):
    """A course made of video lessons. Finishing every lesson earns a certificate."""

    __tablename__ = "courses"

    id: Mapped[int] = mapped_column(primary_key=True)
    category_id: Mapped[int | None] = mapped_column(
        ForeignKey("course_categories.id", ondelete="SET NULL"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(COURSE_TITLE_MAX_LENGTH))
    slug: Mapped[str] = mapped_column(String(COURSE_SLUG_MAX_LENGTH), unique=True, index=True)
    summary: Mapped[str] = mapped_column(String(COURSE_SUMMARY_MAX_LENGTH), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    # What students learn, printed on their certificate.
    outcome: Mapped[str] = mapped_column(
        String(COURSE_OUTCOME_MAX_LENGTH), default="", server_default=""
    )
    instructor: Mapped[str] = mapped_column(String(NAME_MAX_LENGTH), default="")
    level: Mapped[str] = mapped_column(String(COURSE_LEVEL_MAX_LENGTH), default="")
    language: Mapped[str] = mapped_column(String(COURSE_LANGUAGE_MAX_LENGTH), default="")
    cover_path: Mapped[str | None] = mapped_column(String(FILE_PATH_MAX_LENGTH), nullable=True)
    # In whole rupees. 0 means the course is free.
    price_inr: Mapped[int] = mapped_column(Integer, default=0)
    # For paid courses: months of access one purchase gives (0 means it never ends),
    # and the price of another period once it has ended.
    access_months: Mapped[int] = mapped_column(
        Integer,
        default=COURSE_ACCESS_MONTHS_DEFAULT,
        server_default=str(COURSE_ACCESS_MONTHS_DEFAULT),
    )
    renewal_price_inr: Mapped[int] = mapped_column(
        Integer,
        default=COURSE_RENEWAL_PRICE_DEFAULT_INR,
        server_default=str(COURSE_RENEWAL_PRICE_DEFAULT_INR),
    )
    is_published: Mapped[bool] = mapped_column(Boolean, default=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    category: Mapped[CourseCategory | None] = relationship(back_populates="courses", lazy="joined")
    lessons: Mapped[list["Lesson"]] = relationship(
        back_populates="course",
        cascade="all, delete-orphan",
        order_by="[Lesson.sort_order, Lesson.id]",
    )


class Lesson(TimestampMixin, Base):
    """One video lecture in a course. The video is either a file uploaded to the site,
    kept private (``video_path``), or a link to YouTube, Vimeo, Google Drive or a video
    file elsewhere (``video_url``). An uploaded file wins when both are set."""

    __tablename__ = "lessons"

    id: Mapped[int] = mapped_column(primary_key=True)
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(LESSON_TITLE_MAX_LENGTH))
    description: Mapped[str] = mapped_column(Text, default="")
    video_url: Mapped[str] = mapped_column(String(VIDEO_URL_MAX_LENGTH), default="")
    video_path: Mapped[str | None] = mapped_column(String(FILE_PATH_MAX_LENGTH), nullable=True)
    video_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    video_size: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    video_name: Mapped[str | None] = mapped_column(
        String(LESSON_VIDEO_NAME_MAX_LENGTH), nullable=True
    )
    duration_minutes: Mapped[int] = mapped_column(Integer, default=0)
    # Preview lessons can be watched before enrolling.
    is_preview: Mapped[bool] = mapped_column(Boolean, default=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    course: Mapped[Course] = relationship(back_populates="lessons")
