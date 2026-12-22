"""parent confirmation for students under 18

Existing students have no parent email, so their accounts keep working.

Revision ID: c4d2e3f5a6b7
Revises: b3c1d2e4f5a6
Create Date: 2026-12-22 19:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c4d2e3f5a6b7"
down_revision: str | Sequence[str] | None = "b3c1d2e4f5a6"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    moment = sa.DateTime(timezone=True)
    op.add_column("students", sa.Column("parent_email", sa.String(length=255), nullable=True))
    op.add_column("students", sa.Column("parent_confirmed_at", moment, nullable=True))
    op.add_column("students", sa.Column("parent_code_hash", sa.String(length=64), nullable=True))
    op.add_column("students", sa.Column("parent_code_expires_at", moment, nullable=True))
    op.add_column(
        "students",
        sa.Column("parent_code_tries", sa.Integer(), nullable=False, server_default="0"),
    )


def downgrade() -> None:
    """Downgrade schema."""
    # Accounts still waiting for a parent must not open up when the columns go.
    op.execute(
        "DELETE FROM students WHERE parent_email IS NOT NULL AND parent_confirmed_at IS NULL"
    )
    op.drop_column("students", "parent_code_tries")
    op.drop_column("students", "parent_code_expires_at")
    op.drop_column("students", "parent_code_hash")
    op.drop_column("students", "parent_confirmed_at")
    op.drop_column("students", "parent_email")
