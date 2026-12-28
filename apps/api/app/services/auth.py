"""Admin passwords, session tokens and sign-in."""

import asyncio
import hashlib
import hmac
import os
import sys
import threading
import time
from collections.abc import AsyncIterator, Callable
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
    ADMIN_LOGIN_EMAIL_MAX_FAILURES,
    ADMIN_LOGIN_LOCK_SECONDS,
    ADMIN_LOGIN_MAX_FAILURES,
    ADMIN_TOKEN_TYPE,
    JWT_ALGORITHM,
    OWNER,
    PASSWORD_NICENESS,
    PASSWORD_QUEUE_MAX,
    PASSWORD_WAIT_MAX_SECONDS,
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
    if hashed.startswith("!"):
        # An admin who hasn't chosen a password yet. Takes as long as a wrong password.
        password_hash.verify(password, DUMMY_HASH)
        return False
    return password_hash.verify(password, hashed)


def _step_back() -> None:
    """Let the thread that answers requests go first when the processor is busy. On Linux
    this counts for one thread, and for the helpers that hashing starts from it."""
    if sys.platform == "linux":
        os.setpriority(os.PRIO_PROCESS, threading.get_native_id(), PASSWORD_NICENESS)


# Hashing is slow on purpose and takes 64 MB each time. One thread of its own keeps a rush
# of sign-ins from freezing other requests, filling the memory or holding up emails. Each
# hash already uses several processor cores where there are any.
_hashing = ThreadPoolExecutor(1, thread_name_prefix="password", initializer=_step_back)
# Sign-ins under way, and how long one password took lately.
_places_taken = 0
_seconds_each = 0.1
_started_at: float | None = None


def _expected_wait() -> float:
    # The one being checked now may already have taken longer than the ones before.
    so_far = time.monotonic() - _started_at if _started_at is not None else 0
    return _places_taken * max(_seconds_each, so_far)


async def password_place() -> AsyncIterator[None]:
    """For routes that check or set a password: take a place in the queue before any other
    work, or answer 503 at once when the wait would be too long."""
    global _places_taken
    if _places_taken >= PASSWORD_QUEUE_MAX or _expected_wait() > PASSWORD_WAIT_MAX_SECONDS:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Many people are signing in right now. Please try again in a few seconds.",
            headers={"Retry-After": "5"},
        )
    _places_taken += 1
    try:
        yield
    finally:
        _places_taken -= 1


async def _in_turn[T](work: Callable[..., T], *args: str) -> T:
    def timed() -> T:
        global _seconds_each, _started_at
        _started_at = start = time.monotonic()
        try:
            return work(*args)
        finally:
            _started_at = None
            _seconds_each = 0.8 * _seconds_each + 0.2 * (time.monotonic() - start)

    return await asyncio.get_running_loop().run_in_executor(_hashing, timed)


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


async def _claim_attempt(email: str, visitor: str) -> None:
    """Count this sign-in as wrong until it proves right, or refuse it if the email is
    blocked. Counting first means guesses sent all at once can't slip past the limit.

    Counted for each address, so a stranger's guesses don't block the admin, and with a
    higher limit for the email from all addresses, against guessing from many. Emails
    without an account are counted too, so the answer never shows which ones exist."""
    here, everywhere = _failure_keys(email, visitor)
    wait = await rate_limit.claim_failure(here, ADMIN_LOGIN_MAX_FAILURES, ADMIN_LOGIN_LOCK_SECONDS)
    # Refused tries don't count for the email, or one address could block it after all.
    wait = wait or await rate_limit.claim_failure(
        everywhere, ADMIN_LOGIN_EMAIL_MAX_FAILURES, ADMIN_LOGIN_LOCK_SECONDS
    )
    if wait:
        minutes = (wait + 59) // 60
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many wrong passwords. Sign-in is blocked for this email. "
            f"Try again in {minutes} minute{'' if minutes == 1 else 's'}.",
            headers={"Retry-After": str(wait)},
        )


def _failure_keys(email: str, visitor: str) -> tuple[str, str]:
    everywhere = f"admin sign-in {email.lower()}"
    return f"{everywhere} from {visitor}", everywhere


async def get_admin_by_email(session: AsyncSession, email: str) -> AdminUser | None:
    return await session.scalar(
        select(AdminUser).where(func.lower(AdminUser.email) == email.lower())
    )


async def authenticate(
    session: AsyncSession, email: str, password: str, visitor: str
) -> AdminUser | None:
    """Return the active admin with this email and password, or None. Answers 429 after
    too many wrong passwords in a row, even for the right one, until the block ends."""
    await _claim_attempt(email, visitor)
    admin = await get_admin_by_email(session, email)
    # Others can use the database connection while the password is checked.
    await session.commit()
    if admin is None:
        await verify_password_async(password, DUMMY_HASH)
        return None
    if not admin.is_active or not await verify_password_async(password, admin.password_hash):
        return None
    for key in _failure_keys(email, visitor):
        await rate_limit.clear_failures(key)
    return admin


async def create_or_update_admin(
    session: AsyncSession, email: str, name: str, password: str, role: str | None = None
) -> bool:
    """Create an admin, or reset an existing one's name and password. Returns True if created.
    This is also the way back in for the only owner who lost their phone, so it turns their
    two-step sign-in off."""
    existing = await get_admin_by_email(session, email)
    if existing:
        existing.password_hash = hash_password(password)
        existing.name = name
        existing.is_active = True
        existing.role = role or existing.role
        existing.totp_seed = existing.totp_enabled_at = existing.recovery_codes = None
    else:
        admin = AdminUser(email=email, name=name, password_hash=hash_password(password))
        admin.role = role or OWNER
        session.add(admin)
    await session.commit()
    return existing is None
