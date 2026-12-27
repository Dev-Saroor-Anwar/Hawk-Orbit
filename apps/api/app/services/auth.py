"""Admin passwords, session tokens and sign-in."""

import asyncio
import hashlib
import hmac
from datetime import timedelta

import jwt
from fastapi import HTTPException, status
from pwdlib import PasswordHash
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.constants import (
    ADMIN_LOGIN_ADDRESS_LIMIT,
    ADMIN_LOGIN_LOCK_SECONDS,
    ADMIN_LOGIN_MAX_FAILURES,
    ADMIN_TOKEN_TYPE,
    JWT_ALGORITHM,
)
from app.database import utcnow
from app.models import AdminUser
from app.services import rate_limit
from app.services.rate_limit import Limit

password_hash = PasswordHash.recommended()

# Used to spend the same time on unknown emails as on real ones.
DUMMY_HASH = password_hash.hash("dummy-password-for-timing")


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    return password_hash.verify(password, hashed)


async def hash_password_async(password: str) -> str:
    """Hashing is slow on purpose, so web requests do it in a thread."""
    return await asyncio.to_thread(hash_password, password)


async def verify_password_async(password: str, hashed: str) -> bool:
    return await asyncio.to_thread(verify_password, password, hashed)


def password_stamp(hashed: str) -> str:
    """A short code for the current password. A token carrying it stops working as soon
    as the password changes."""
    key = get_settings().secret_key.encode()
    return hmac.new(key, hashed.encode(), hashlib.sha256).hexdigest()[:32]


def create_token(
    subject_id: int, token_type: str, lifetime: timedelta, stamp: str | None = None
) -> str:
    """A signed sign-in token. ``token_type`` keeps student tokens from opening the admin
    panel. ``stamp`` ties the token to a password, see ``password_stamp``."""
    now = utcnow()
    payload = {"sub": str(subject_id), "typ": token_type, "iat": now, "exp": now + lifetime}
    if stamp is not None:
        payload["pwd"] = stamp
    return jwt.encode(payload, get_settings().secret_key, algorithm=JWT_ALGORITHM)


def read_token(token: str, token_type: str) -> int | None:
    """Return the id in a valid token of this type, or None if it is invalid or expired."""
    stamped = read_stamped_token(token, token_type)
    return stamped[0] if stamped else None


def read_stamped_token(token: str, token_type: str) -> tuple[int, str] | None:
    """Like ``read_token``, and also returns the token's password stamp ("" without one)."""
    try:
        payload = jwt.decode(token, get_settings().secret_key, algorithms=[JWT_ALGORITHM])
        # Admin tokens made before token types existed have no "typ".
        if payload.get("typ", ADMIN_TOKEN_TYPE) != token_type:
            return None
        return int(payload["sub"]), str(payload.get("pwd", ""))
    except (jwt.InvalidTokenError, KeyError, ValueError):
        return None


def create_session_token(admin_id: int) -> str:
    hours = get_settings().session_hours
    return create_token(admin_id, ADMIN_TOKEN_TYPE, timedelta(hours=hours))


def read_session_token(token: str) -> int | None:
    """Return the admin id in a valid session token, or None if it is invalid or expired."""
    return read_token(token, ADMIN_TOKEN_TYPE)


async def check_address(visitor: str) -> None:
    """Stop one address from trying many admin emails."""
    await rate_limit.check(
        "Too many sign-in tries. Please wait a few minutes and try again.",
        Limit(f"admin sign-in from {visitor}", ADMIN_LOGIN_ADDRESS_LIMIT, ADMIN_LOGIN_LOCK_SECONDS),
    )


async def _claim_attempt(email: str) -> None:
    """Count this sign-in as wrong until it proves right, or refuse it if the email is
    blocked. Counting first means guesses sent all at once can't slip past the limit.

    Counted by email and not by IP address, because an attacker can change or fake their
    address. Emails without an account are counted too, so the answer never shows which
    ones exist."""
    wait = await rate_limit.claim_failure(
        _failure_key(email), ADMIN_LOGIN_MAX_FAILURES, ADMIN_LOGIN_LOCK_SECONDS
    )
    if wait:
        minutes = (wait + 59) // 60
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many wrong passwords. Sign-in is blocked for this email. "
            f"Try again in {minutes} minute{'' if minutes == 1 else 's'}.",
            headers={"Retry-After": str(wait)},
        )


def _failure_key(email: str) -> str:
    return f"admin sign-in {email.lower()}"


async def get_admin_by_email(session: AsyncSession, email: str) -> AdminUser | None:
    return await session.scalar(
        select(AdminUser).where(func.lower(AdminUser.email) == email.lower())
    )


async def authenticate(session: AsyncSession, email: str, password: str) -> AdminUser | None:
    """Return the active admin with this email and password, or None. Answers 429 after
    too many wrong passwords in a row, even for the right one, until the block ends."""
    await _claim_attempt(email)
    admin = await get_admin_by_email(session, email)
    if admin is None:
        await verify_password_async(password, DUMMY_HASH)
        return None
    if not admin.is_active or not await verify_password_async(password, admin.password_hash):
        return None
    await rate_limit.clear_failures(_failure_key(email))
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
