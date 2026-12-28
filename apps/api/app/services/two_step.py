"""Two-step sign-in for admins: a 6-digit code from an authenticator app after the password.

Codes follow RFC 6238, the standard all authenticator apps use. Each works once and for
about a minute. Recovery codes, shown once when two-step sign-in is turned on, get an admin
in who lost their phone.
"""

import base64
import hashlib
import hmac
import secrets
import struct
import time
from datetime import timedelta
from urllib.parse import quote

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.constants import (
    ADMIN_LOGIN_LOCK_SECONDS,
    ADMIN_LOGIN_MAX_FAILURES,
    CERTIFICATE_CODE_ALPHABET,
    RECOVERY_CODE_COUNT,
    TOTP_DIGITS,
    TOTP_PERIOD_SECONDS,
    TWO_STEP_MINUTES,
    TWO_STEP_TOKEN_TYPE,
)
from app.database import utcnow
from app.models import AdminUser
from app.services import rate_limit
from app.services.auth import create_token, password_stamp, read_sign_in

ISSUER = "Hawk Orbit"


def _keyed_hash(text: str) -> bytes:
    return hmac.new(get_settings().secret_key.encode(), text.encode(), hashlib.sha256).digest()


def _secret(admin: AdminUser) -> bytes:
    return _keyed_hash(f"two-step:{admin.id}:{admin.totp_seed}")[:20]


def code_at(secret: bytes, step: int) -> str:
    """The code an authenticator app shows during this time step."""
    digest = hmac.new(secret, struct.pack(">Q", step), hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    number = int.from_bytes(digest[offset : offset + 4]) & 0x7FFFFFFF
    return str(number % 10**TOTP_DIGITS).zfill(TOTP_DIGITS)


def _hash_recovery(admin_id: int, code: str) -> str:
    plain = "".join(letter for letter in code.upper() if letter.isalnum())
    return _keyed_hash(f"recovery:{admin_id}:{plain}").hex()


def setup_details(admin: AdminUser) -> tuple[str, str]:
    """The secret to type into an app, and the same as the address inside the QR code."""
    secret = base64.b32encode(_secret(admin)).decode()
    label = quote(f"{ISSUER}:{admin.email}")
    return secret, f"otpauth://totp/{label}?secret={secret}&issuer={quote(ISSUER)}"


def pending_token(admin: AdminUser) -> str:
    """Proof that the password was right, to send back with the code."""
    return create_token(
        admin.id,
        TWO_STEP_TOKEN_TYPE,
        timedelta(minutes=TWO_STEP_MINUTES),
        password_stamp(admin.password_hash),
    )


async def admin_from_pending(session: AsyncSession, token: str) -> AdminUser | None:
    sign_in = read_sign_in(token, TWO_STEP_TOKEN_TYPE)
    admin = await session.get(AdminUser, sign_in.person_id) if sign_in else None
    if admin is None or not admin.is_active or not sign_in.matches(admin.password_hash):
        return None
    return admin


async def _use_app_code(session: AsyncSession, admin: AdminUser, code: str) -> bool:
    secret, now = _secret(admin), int(time.time()) // TOTP_PERIOD_SECONDS
    # One step either way, for phones whose clock is a little off.
    for step in (now, now - 1, now + 1):
        if hmac.compare_digest(code_at(secret, step).encode(), code.encode()):
            result = await session.execute(
                update(AdminUser)
                .where(AdminUser.id == admin.id, AdminUser.totp_last_step < step)
                .values(totp_last_step=step)
                .execution_options(synchronize_session=False)
            )
            return result.rowcount == 1
    return False


async def _use_recovery_code(session: AsyncSession, admin: AdminUser, code: str) -> bool:
    # Locked, so one code sent twice at once works once.
    unused = await session.scalar(
        select(AdminUser.recovery_codes).where(AdminUser.id == admin.id).with_for_update()
    )
    hashed = _hash_recovery(admin.id, code)
    if hashed not in (unused or []):
        return False
    admin.recovery_codes = [other for other in unused if other != hashed]
    return True


async def check_code(session: AsyncSession, admin: AdminUser, code: str) -> None:
    """Accept a code from the app or a recovery code, or answer 400. The caller commits."""
    key = f"admin two-step {admin.id}"
    wait = await rate_limit.claim_failure(key, ADMIN_LOGIN_MAX_FAILURES, ADMIN_LOGIN_LOCK_SECONDS)
    if wait:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Too many wrong codes. Try again in {(wait + 59) // 60} minutes.",
            headers={"Retry-After": str(wait)},
        )
    code = "".join(code.split())
    if code.isascii() and code.isdigit() and len(code) == TOTP_DIGITS:
        right = await _use_app_code(session, admin, code)
    else:
        right = admin.two_step_enabled and await _use_recovery_code(session, admin, code)
    if not right:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "That code isn't right, or was already used. Wait for the next one and try again.",
        )
    await rate_limit.clear_failures(key)


async def start(session: AsyncSession, admin: AdminUser) -> tuple[str, str]:
    """Make a new secret. It counts only after ``finish``."""
    if admin.two_step_enabled:
        raise HTTPException(status.HTTP_409_CONFLICT, "Two-step sign-in is already on.")
    admin.totp_seed = secrets.token_hex(16)
    admin.totp_last_step = 0
    await session.commit()
    return setup_details(admin)


async def finish(session: AsyncSession, admin: AdminUser, code: str) -> list[str]:
    """Turn two-step sign-in on once the app shows the right code. Returns the recovery
    codes, which can't be seen again."""
    if admin.two_step_enabled or admin.totp_seed is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Start setting up two-step sign-in again.")
    await check_code(session, admin, code)
    codes = []
    for _ in range(RECOVERY_CODE_COUNT):
        letters = "".join(secrets.choice(CERTIFICATE_CODE_ALPHABET) for _ in range(10))
        codes.append(f"{letters[:5]}-{letters[5:]}")
    admin.recovery_codes = [_hash_recovery(admin.id, code) for code in codes]
    admin.totp_enabled_at = utcnow()
    await session.commit()
    return codes


def turn_off(admin: AdminUser) -> None:
    """The caller commits."""
    admin.totp_seed = None
    admin.totp_enabled_at = None
    admin.recovery_codes = None
