"""admin roles, two-step sign-in, activity log, and payments that outlive an account

Revision ID: b9c7d8e0f1a2
Revises: a8b6c7d9e0f1
Create Date: 2026-12-28 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b9c7d8e0f1a2"
down_revision: str | Sequence[str] | None = "a8b6c7d9e0f1"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

STUDENT_KEY = "fk_payments_student_id_students"


def upgrade() -> None:
    """Upgrade schema."""
    # rollback-safe: only adds, except that payments.student_id may now be empty. The version
    # before never empties it, and leaves payments without a student out of its lists.
    op.add_column(
        "admin_users",
        sa.Column("role", sa.String(length=20), server_default="owner", nullable=False),
    )
    op.add_column("admin_users", sa.Column("totp_seed", sa.String(length=64), nullable=True))
    op.add_column(
        "admin_users", sa.Column("totp_enabled_at", sa.DateTime(timezone=True), nullable=True)
    )
    op.add_column(
        "admin_users",
        sa.Column("totp_last_step", sa.BigInteger(), server_default="0", nullable=False),
    )
    op.add_column("admin_users", sa.Column("recovery_codes", sa.JSON(), nullable=True))
    op.add_column(
        "admin_users", sa.Column("last_sign_in_at", sa.DateTime(timezone=True), nullable=True)
    )

    op.create_table(
        "admin_activity",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("admin_id", sa.Integer(), nullable=True),
        sa.Column("admin_name", sa.String(length=120), nullable=False),
        sa.Column("action", sa.String(length=80), nullable=False),
        sa.Column("detail", sa.String(length=300), nullable=False),
        sa.ForeignKeyConstraint(
            ["admin_id"],
            ["admin_users.id"],
            name=op.f("fk_admin_activity_admin_id_admin_users"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_admin_activity")),
    )
    op.create_index("ix_admin_activity_created_at_id", "admin_activity", ["created_at", "id"])
    op.create_index(op.f("ix_admin_activity_admin_id"), "admin_activity", ["admin_id"])

    op.add_column(
        "students",
        sa.Column("language", sa.String(length=5), server_default="en", nullable=False),
    )
    op.add_column(
        "students", sa.Column("email_confirmed_at", sa.DateTime(timezone=True), nullable=True)
    )

    op.add_column(
        "applications",
        sa.Column("is_kept", sa.Boolean(), server_default=sa.false(), nullable=False),
    )
    op.add_column("applications", sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True))

    op.add_column("payments", sa.Column("buyer_name", sa.String(length=120), nullable=True))
    op.add_column("payments", sa.Column("buyer_email", sa.String(length=255), nullable=True))
    op.add_column(
        "payments", sa.Column("account_deleted_at", sa.DateTime(timezone=True), nullable=True)
    )
    op.alter_column("payments", "student_id", existing_type=sa.Integer(), nullable=True)
    op.drop_constraint(op.f(STUDENT_KEY), "payments", type_="foreignkey")
    op.create_foreign_key(
        op.f(STUDENT_KEY), "payments", "students", ["student_id"], ["id"], ondelete="SET NULL"
    )


def downgrade() -> None:
    """Downgrade schema. Stops if a payment's student was deleted: that record must be kept."""
    op.alter_column("payments", "student_id", existing_type=sa.Integer(), nullable=False)
    op.drop_constraint(op.f(STUDENT_KEY), "payments", type_="foreignkey")
    op.create_foreign_key(
        op.f(STUDENT_KEY), "payments", "students", ["student_id"], ["id"], ondelete="CASCADE"
    )
    for column in ("account_deleted_at", "buyer_email", "buyer_name"):
        op.drop_column("payments", column)
    for column in ("ended_at", "is_kept"):
        op.drop_column("applications", column)
    for column in ("email_confirmed_at", "language"):
        op.drop_column("students", column)
    op.drop_table("admin_activity")
    for column in (
        "last_sign_in_at",
        "recovery_codes",
        "totp_last_step",
        "totp_enabled_at",
        "totp_seed",
        "role",
    ):
        op.drop_column("admin_users", column)
