from datetime import timedelta
from typing import Annotated

import jwt
from fastapi import Cookie, Depends, HTTPException, status
from pwdlib import PasswordHash
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_session, utcnow
from app.models import AdminUser

ALGORITHM = "HS256"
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
    return jwt.encode(payload, settings.secret_key, algorithm=ALGORITHM)


def _unauthorised() -> HTTPException:
    return HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not signed in")


async def get_current_admin(
    session: Annotated[AsyncSession, Depends(get_session)],
    ho_admin_session: Annotated[str | None, Cookie()] = None,
) -> AdminUser:
    if not ho_admin_session:
        raise _unauthorised()
    try:
        payload = jwt.decode(ho_admin_session, get_settings().secret_key, algorithms=[ALGORITHM])
        admin_id = int(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise _unauthorised() from None

    admin = await session.get(AdminUser, admin_id)
    if admin is None or not admin.is_active:
        raise _unauthorised()
    return admin


CurrentAdmin = Annotated[AdminUser, Depends(get_current_admin)]
