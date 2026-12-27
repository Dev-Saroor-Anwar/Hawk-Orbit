from datetime import datetime
from typing import Any

from sqlalchemy import JSON, DateTime, ForeignKey, Index, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base, TimestampMixin, utcnow


class Job(TimestampMixin, Base):
    """Work done outside a web request, such as an email. See ``services/jobs.py``."""

    __tablename__ = "jobs"
    __table_args__ = (
        # For finding the next job to run. Finished jobs aren't in it.
        Index(
            "ix_jobs_waiting", "run_at", postgresql_where=text("status IN ('queued', 'running')")
        ),
        Index("ix_jobs_created_at", "created_at"),
    )

    # Random, so nobody can guess another job's id.
    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    kind: Mapped[str] = mapped_column(String(40))
    # "queued", "running", "done", or "failed" once every try is used up.
    status: Mapped[str] = mapped_column(String(10), default="queued")
    # What to work on. Emptied when the job is done.
    payload: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    result: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    # A second job with the same key is never added.
    key: Mapped[str | None] = mapped_column(String(160), unique=True, nullable=True)
    attempts: Mapped[int] = mapped_column(default=0)
    max_attempts: Mapped[int] = mapped_column(default=1)
    # When it may run next.
    run_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    # A running job belongs to its worker until then. After that the worker must have
    # died, and another one may take over.
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Why the last try failed, in words an admin may read.
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    admin_id: Mapped[int | None] = mapped_column(
        ForeignKey("admin_users.id", ondelete="SET NULL"), nullable=True
    )
