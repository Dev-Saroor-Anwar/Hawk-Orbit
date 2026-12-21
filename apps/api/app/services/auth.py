"""Admin passwords, session tokens and sign-in."""

from datetime import timedelta

import jwt
from pwdlib import PasswordHash
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.constants import ADMIN_TOKEN_TYPE, JWT_ALGORITHM
from app.database import utcnow
from app.models import AdminUser

password_hash = PasswordHash.recommended()

# Used to spend the same time on unknown emails as on real ones.
DUMMY_HASH = password_hash.hash("dummy-password-for-timing")


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    return password_hash.verify(password, hashed)


def create_token(subject_id: int, token_type: str, lifetime: timedelta) -> str:
    """A signed sign-in token. ``token_type`` keeps student tokens from opening the admin panel."""
    now = utcnow()
    payload = {"sub": str(subject_id), "typ": token_type, "iat": now, "exp": now + lifetime}
    return jwt.encode(payload, get_settings().secret_key, algorithm=JWT_ALGORITHM)


def read_token(token: str, token_type: str) -> int | None:
    """Return the id in a valid token of this type, or None if it is invalid or expired."""
    try:
        payload = jwt.decode(token, get_settings().secret_key, algorithms=[JWT_ALGORITHM])
        # Admin tokens made before token types existed have no "typ".
        if payload.get("typ", ADMIN_TOKEN_TYPE) != token_type:
            return None
        return int(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        return None


def create_session_token(admin_id: int) -> str:
    hours = get_settings().session_hours
    return create_token(admin_id, ADMIN_TOKEN_TYPE, timedelta(hours=hours))


def read_session_token(token: str) -> int | None:
    """Return the admin id in a valid session token, or None if it is invalid or expired."""
    return read_token(token, ADMIN_TOKEN_TYPE)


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
