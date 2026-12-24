"""what students learned, on courses and certificates

Certificates that already exist get their course's summary.

Revision ID: d5e3f4a6b7c8
Revises: c4d2e3f5a6b7
Create Date: 2026-12-23 15:30:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d5e3f4a6b7c8"
down_revision: str | Sequence[str] | None = "c4d2e3f5a6b7"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "courses", sa.Column("outcome", sa.String(length=200), nullable=False, server_default="")
    )
    op.add_column(
        "certificates",
        sa.Column("course_outcome", sa.String(length=300), nullable=False, server_default=""),
    )
    op.execute(
        "UPDATE certificates SET course_outcome = courses.summary "
        "FROM courses WHERE courses.id = certificates.course_id"
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("certificates", "course_outcome")
    op.drop_column("courses", "outcome")
