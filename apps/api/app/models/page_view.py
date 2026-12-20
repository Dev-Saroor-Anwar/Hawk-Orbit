from datetime import datetime

from sqlalchemy import DateTime, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.constants import PAGE_PATH_MAX_LENGTH, VISITOR_HASH_LENGTH
from app.database import Base, utcnow


class PageView(Base):
    """One load of a public page. Refreshes count as new views."""

    __tablename__ = "page_views"
    __table_args__ = (Index("ix_page_views_viewed_at", "viewed_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    path: Mapped[str] = mapped_column(String(PAGE_PATH_MAX_LENGTH))
    # A daily-salted hash, so the same person counts once per day without being tracked.
    visitor: Mapped[str] = mapped_column(String(VISITOR_HASH_LENGTH))
    viewed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
