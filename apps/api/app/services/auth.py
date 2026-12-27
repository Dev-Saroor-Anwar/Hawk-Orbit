"""Admin passwords, session tokens and sign-in."""

import asyncio
import hashlib
import hmac
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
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
    PASSWORD_QUEUE_MAX,
    PASSWORD_THREADS,
)
from app.database import utcnow
from app.models import AdminUser
from app.services import rate_limit, sessions
from app.services.rate_limit import Limit

password_hash = PasswordHash.recommended()

# Used to spend the same time on unknown emails as on real ones.
DUMMY_HASH = password_hash.hash("dummy-password-for-timing")


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    return password_hash.verify(password, hashed)


# Hashing is slow on purpose and takes 64 MB each time. Threads of its own keep a rush of
# sign-ins from freezing other requests, filling the memory or holding up emails.
_hashing = ThreadPoolExecutor(PASSWORD_THREADS, thread_name_prefix="password")
_waiting = 0


async def _in_turn[T](work: Callable[..., T], *args: str) -> T:
    """Wait for a free thread, or answer 503 when too many are waiting already: they would
    give up before their turn came."""
    global _waiting
    if _waiting >= PASSWORD_QUEUE_MAX:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Many people are signing in right now. Please try again in a few seconds.",
            headers={"Retry-After": "5"},
        )
    _waiting += 1
    try:
        return await asyncio.get_running_loop().run_in_executor(_hashing, work, *args)
    finally:
        _waiting -= 1


async def hash_password_async(password: str) -> str:
    return await _in_turn(hash_password, password)


async def verify_password_async(password: str, hashed: str) -> bool:
    return await _in_turn(verify_password, password, hashed)


def password_stamp(hashed: str) -> str:
    """A short code for the current password. A token carrying it stops working as soon
    as the password changes."""
    key = get_settings().secret_key.encode()
    return hmac.new(key, hashed.encode(), hashlib.sha256).hexdigest()[:32]


def create_token(
    subject_id: int,
    token_type: str,
    lifetime: timedelta,
    stamp: str | None = None,
    session_id: str | None = None,
) -> str:
    """A signed sign-in token. ``token_type`` keeps student tokens from opening the admin
    panel. ``stamp`` ties the token to a password, see ``password_stamp``, and
    ``session_id`` to a session that can be ended, see ``sessions``."""
    now = utcnow()
    payload = {"sub": str(subject_id), "typ": token_type, "iat": now, "exp": now + lifetime}
    if stamp is not None:
        payload["pwd"] = stamp
    if session_id is not None:
        payload["sid"] = session_id
    return jwt.encode(payload, get_settings().secret_key, algorithm=JWT_ALGORITHM)


@dataclass(frozen=True)
class SignIn:
    """What a valid token says."""

    person_id: int
    stamp: str
    session_id: str | None

    def matches(self, password_hash: str) -> bool:
        """Whether the password is still the one the token was made with."""
        return hmac.compare_digest(self.stamp.encode(), password_stamp(password_hash).encode())


def read_token(token: str, token_type: str) -> int | None:
    """Return the id in a valid token of this type, or None if it is invalid or expired."""
    sign_in = read_sign_in(token, token_type)
    return sign_in.person_id if sign_in else None


def read_sign_in(token: str, token_type: str) -> SignIn | None:
    """Like ``read_token``, with everything the token says. Whether the session was ended
    and the password changed is still to be checked."""
    try:
        payload = jwt.decode(token, get_settings().secret_key, algorithms=[JWT_ALGORITHM])
        # Admin tokens made before token types existed have no "typ".
        if payload.get("typ", ADMIN_TOKEN_TYPE) != token_type:
            return None
        return SignIn(int(payload["sub"]), str(payload.get("pwd", "")), payload.get("sid"))
    except (jwt.InvalidTokenError, KeyError, ValueError):
        return None


async def start_session(admin: AdminUser) -> str:
    """A sign-in that ends early if the admin signs out or their password changes."""
    lifetime = timedelta(hours=get_settings().session_hours)
    return create_token(
        admin.id,
        ADMIN_TOKEN_TYPE,
        lifetime,
        password_stamp(admin.password_hash),
        await sessions.start(f"admin {admin.id}", lifetime),
    )


async def admin_from_token(session: AsyncSession, token: str) -> AdminUser | None:
    """The active admin a token belongs to, or None if it is no longer good."""
    sign_in = read_sign_in(token, ADMIN_TOKEN_TYPE)
    if sign_in is None or not await sessions.is_open(
        sign_in.session_id, f"admin {sign_in.person_id}"
    ):
        return None
    admin = await session.get(AdminUser, sign_in.person_id)
    if admin is None or not admin.is_active or not sign_in.matches(admin.password_hash):
        return None
    return admin


async def end_session(token: str | None, token_type: str) -> None:
    sign_in = read_sign_in(token, token_type) if token else None
    if sign_in is not None:
        await sessions.end(sign_in.session_id)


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
    # Others can use the database connection while the password is checked.
    await session.commit()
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
