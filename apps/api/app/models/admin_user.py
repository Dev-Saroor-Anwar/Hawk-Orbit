from datetime import datetime

from sqlalchemy import JSON, BigInteger, Boolean, DateTime, String
from sqlalchemy.orm import Mapped, mapped_column

from app.constants import ADMIN_ROLE_MAX_LENGTH, EMAIL_MAX_LENGTH, NAME_MAX_LENGTH, OWNER
from app.database import Base, TimestampMixin


class AdminUser(TimestampMixin, Base):
    __tablename__ = "admin_users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(EMAIL_MAX_LENGTH), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(NAME_MAX_LENGTH))
    password_hash: Mapped[str] = mapped_column(String(255))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    # What they may do, see ADMIN_ROLES. Everyone from before there were roles is an owner.
    role: Mapped[str] = mapped_column(
        String(ADMIN_ROLE_MAX_LENGTH), default=OWNER, server_default=OWNER
    )
    # Two-step sign-in, see services/two_step.py. The secret is worked out from this seed
    # and SECRET_KEY, so a copy of the database isn't enough to make codes.
    totp_seed: Mapped[str | None] = mapped_column(String(64), nullable=True)
    totp_enabled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # The time step of the last code used, so no code works twice.
    totp_last_step: Mapped[int] = mapped_column(BigInteger, default=0, server_default="0")
    # Hashes of the recovery codes that are still unused.
    recovery_codes: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    last_sign_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    @property
    def two_step_enabled(self) -> bool:
        return self.totp_enabled_at is not None
