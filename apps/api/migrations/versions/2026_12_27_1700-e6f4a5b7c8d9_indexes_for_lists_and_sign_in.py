"""indexes for sign-in, refunds and the admin lists

Only adds indexes, so older versions of the API keep working with it.

Revision ID: e6f4a5b7c8d9
Revises: d5e3f4a6b7c8
Create Date: 2026-12-27 17:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e6f4a5b7c8d9"
down_revision: str | Sequence[str] | None = "d5e3f4a6b7c8"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_index("ix_students_email_lower", "students", [sa.text("lower(email)")])
    op.create_index(
        "ix_students_awaiting_parent",
        "students",
        ["created_at"],
        postgresql_where=sa.text("parent_email IS NOT NULL AND parent_confirmed_at IS NULL"),
    )
    op.create_index("ix_payments_created_at_id", "payments", ["created_at", "id"])
    op.create_index("ix_payments_razorpay_payment_id", "payments", ["razorpay_payment_id"])
    op.create_index("ix_applications_created_at_id", "applications", ["created_at", "id"])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index("ix_applications_created_at_id", table_name="applications")
    op.drop_index("ix_payments_razorpay_payment_id", table_name="payments")
    op.drop_index("ix_payments_created_at_id", table_name="payments")
    op.drop_index("ix_students_awaiting_parent", table_name="students")
    op.drop_index("ix_students_email_lower", table_name="students")
