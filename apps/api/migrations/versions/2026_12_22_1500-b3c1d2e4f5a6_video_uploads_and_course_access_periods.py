"""video uploads and course access periods

Lessons can hold an uploaded video file. Paid courses give a set number of months of
access (4 by default) and can be renewed (Rs. 50 by default). Existing enrolments in
paid courses get an end date 4 months after they were bought; nothing is deleted.

Revision ID: b3c1d2e4f5a6
Revises: 4484bb34fea7
Create Date: 2026-12-22 15:00:00.000000

"""

import calendar
from datetime import UTC, datetime
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "b3c1d2e4f5a6"
down_revision: Union[str, Sequence[str], None] = "4484bb34fea7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

ACCESS_MONTHS = 4


def _add_months(moment: datetime, months: int) -> datetime:
    index = moment.month - 1 + months
    year, month = moment.year + index // 12, index % 12 + 1
    return moment.replace(
        year=year, month=month, day=min(moment.day, calendar.monthrange(year, month)[1])
    )


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "courses",
        sa.Column("access_months", sa.Integer(), nullable=False, server_default="4"),
    )
    op.add_column(
        "courses",
        sa.Column("renewal_price_inr", sa.Integer(), nullable=False, server_default="50"),
    )
    op.add_column("lessons", sa.Column("video_path", sa.String(length=255), nullable=True))
    op.add_column("lessons", sa.Column("video_type", sa.String(length=50), nullable=True))
    op.add_column("lessons", sa.Column("video_size", sa.BigInteger(), nullable=True))
    op.add_column("lessons", sa.Column("video_name", sa.String(length=255), nullable=True))
    op.add_column(
        "enrollments", sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True)
    )
    op.add_column(
        "payments",
        sa.Column("kind", sa.String(length=20), nullable=False, server_default="purchase"),
    )

    # Give enrolments in paid courses an end date, counted from the purchase.
    connection = op.get_bind()
    rows = connection.execute(
        sa.text(
            """
            SELECT e.id, e.created_at,
                   (SELECT MAX(p.paid_at) FROM payments p
                     WHERE p.student_id = e.student_id AND p.course_id = e.course_id
                       AND p.status = 'paid') AS paid_at
              FROM enrollments e JOIN courses c ON c.id = e.course_id
             WHERE c.price_inr > 0
            """
        )
    ).fetchall()
    for enrollment_id, created_at, paid_at in rows:
        start = paid_at or created_at
        if isinstance(start, str):  # SQLite
            start = datetime.fromisoformat(start)
        if start.tzinfo is None:
            start = start.replace(tzinfo=UTC)
        connection.execute(
            sa.text("UPDATE enrollments SET expires_at = :end WHERE id = :id"),
            {"end": _add_months(start, ACCESS_MONTHS), "id": enrollment_id},
        )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("payments", "kind")
    op.drop_column("enrollments", "expires_at")
    op.drop_column("lessons", "video_name")
    op.drop_column("lessons", "video_size")
    op.drop_column("lessons", "video_type")
    op.drop_column("lessons", "video_path")
    op.drop_column("courses", "renewal_price_inr")
    op.drop_column("courses", "access_months")
