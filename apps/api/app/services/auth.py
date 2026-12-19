"""Admin passwords, session tokens and sign-in."""

from datetime import timedelta

import jwt
from pwdlib import PasswordHash
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.constants import JWT_ALGORITHM
from app.database import utcnow
from app.models import AdminUser

password_hash = PasswordHash.recommended()

# Used to spend the same time on unknown emails as on real ones.
DUMMY_HASH = password_hash.hash("dummy-password-for-timing")


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    return password_hash.verify(password, hashed)


def create_session_token(admin_id: int) -> str:
    settings = get_settings()
    now = utcnow()
    payload = {
        "sub": str(admin_id),
        "iat": now,
        "exp": now + timedelta(hours=settings.session_hours),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=JWT_ALGORITHM)


def read_session_token(token: str) -> int | None:
    """Return the admin id in a valid session token, or None if it is invalid or expired."""
    try:
        payload = jwt.decode(token, get_settings().secret_key, algorithms=[JWT_ALGORITHM])
        return int(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        return None


async def get_admin_by_email(session: AsyncSession, email: str) -> AdminUser | None:
    return await session.scalar(
        select(AdminUser).where(func.lower(AdminUser.email) == email.lower())
    )


async def authenticate(session: AsyncSession, email: str, password: str) -> AdminUser | None:
    """Return the active admin with this email and password, or None."""
    admin = await get_admin_by_email(session, email)
    if admin is None:
        verify_password(password, DUMMY_HASH)
        return None
    if not admin.is_active or not verify_password(password, admin.password_hash):
        return None
    return admin


async def create_or_update_admin(
    session: AsyncSession, email: str, name: str, password: str
) -> bool:
    """Create an admin, or reset an existing one's name and password. Returns True if created."""
    existing = await get_admin_by_email(session, email)
    if existing:
        existing.password_hash = hash_password(password)
        existing.name = name
        existing.is_active = True
    else:
        session.add(AdminUser(email=email, name=name, password_hash=hash_password(password)))
    await session.commit()
    return existing is None
