from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.constants import (
    APPLICATION_KIND_MAX_LENGTH,
    EMAIL_MAX_LENGTH,
    NAME_MAX_LENGTH,
    PHONE_MAX_LENGTH,
)
from app.database import Base, TimestampMixin


class Application(TimestampMixin, Base):
    """An application sent from the Get Involved page (student, volunteer, mentor, partner)."""

    __tablename__ = "applications"
    # For the admin list, newest first.
    __table_args__ = (Index("ix_applications_created_at_id", "created_at", "id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str] = mapped_column(String(APPLICATION_KIND_MAX_LENGTH), index=True)
    name: Mapped[str] = mapped_column(String(NAME_MAX_LENGTH))
    email: Mapped[str] = mapped_column(String(EMAIL_MAX_LENGTH))
    phone: Mapped[str | None] = mapped_column(String(PHONE_MAX_LENGTH), nullable=True)
    # The questions asked for this kind of application, as {question: answer}.
    answers: Mapped[dict[str, str]] = mapped_column(JSON, default=dict)
    message: Mapped[str] = mapped_column(Text, default="")
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    emailed: Mapped[bool] = mapped_column(Boolean, default=False)
    # Taking part in a programme or partnership. Until that ends it isn't cleared.
    is_kept: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    # When taking part ended. The time until it is cleared counts from here, and otherwise
    # from created_at.
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
