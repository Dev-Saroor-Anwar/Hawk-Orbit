"""partial refunds

Revision ID: a8b6c7d9e0f1
Revises: f7a5b6c8d9e0
Create Date: 2026-12-28 09:30:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a8b6c7d9e0f1"
down_revision: str | Sequence[str] | None = "f7a5b6c8d9e0"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "payments", sa.Column("refunded_paise", sa.Integer(), server_default="0", nullable=False)
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("payments", "refunded_paise")
