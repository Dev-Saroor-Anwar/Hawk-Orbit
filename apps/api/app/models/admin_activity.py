from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.constants import ACTIVITY_DETAIL_MAX_LENGTH, NAME_MAX_LENGTH
from app.database import Base, utcnow


class AdminActivity(Base):
    """One thing an admin did. Written by ``services/activity.py``, and never changed."""

    __tablename__ = "admin_activity"
    __table_args__ = (Index("ix_admin_activity_created_at_id", "created_at", "id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    admin_id: Mapped[int | None] = mapped_column(
        ForeignKey("admin_users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    # Copied in, so the entry still says who it was after their account is deleted.
    admin_name: Mapped[str] = mapped_column(String(NAME_MAX_LENGTH))
    # The route, such as "payments.refund_payment". Its wording is in services/activity.py.
    action: Mapped[str] = mapped_column(String(80))
    # What it was done to. Never a student's or applicant's name or email, which have to
    # disappear when they ask for that.
    detail: Mapped[str] = mapped_column(String(ACTIVITY_DETAIL_MAX_LENGTH), default="")
