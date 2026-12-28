"""Admin accounts: their own details, and what owners do with everyone's."""

import secrets
from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.constants import (
    ADMIN_LOGIN_LOCK_SECONDS,
    ADMIN_LOGIN_MAX_FAILURES,
    ADMIN_PASSWORD_LINK_HOURS,
    ADMIN_PASSWORD_TOKEN_TYPE,
    OWNER,
)
from app.models import AdminActivity, AdminUser, Job
from app.schemas.auth import AdminCreate, AdminUpdate
from app.services import rate_limit, two_step
from app.services.auth import (
    create_token,
    get_admin_by_email,
    hash_password_async,
    password_stamp,
    read_sign_in,
    verify_password_async,
)


async def confirm_password(admin: AdminUser, password: str) -> None:
    """Before a change that would let someone take over an unattended computer's account."""
    key = f"admin password check {admin.id}"
    wait = await rate_limit.claim_failure(key, ADMIN_LOGIN_MAX_FAILURES, ADMIN_LOGIN_LOCK_SECONDS)
    if wait:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Too many wrong passwords. Try again in {(wait + 59) // 60} minutes.",
            headers={"Retry-After": str(wait)},
        )
    if not await verify_password_async(password, admin.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Your current password isn't right.")
    await rate_limit.clear_failures(key)


async def rename(session: AsyncSession, admin: AdminUser, name: str) -> None:
    admin.name = name
    await session.commit()


async def change_password(
    session: AsyncSession, admin: AdminUser, current: str, password: str
) -> None:
    """Set a new password. Every sign-in made with the old one ends."""
    await confirm_password(admin, current)
    admin.password_hash = await hash_password_async(password)
    await session.commit()


# Links for choosing a password. Nobody else ever knows it, and it works without email.


def password_link_token(admin: AdminUser) -> str:
    """Works once: the new password makes it stale."""
    return create_token(
        admin.id,
        ADMIN_PASSWORD_TOKEN_TYPE,
        timedelta(hours=ADMIN_PASSWORD_LINK_HOURS),
        password_stamp(admin.password_hash),
    )


async def set_password(session: AsyncSession, token: str, password: str) -> AdminUser:
    sign_in = read_sign_in(token, ADMIN_PASSWORD_TOKEN_TYPE)
    admin = await session.get(AdminUser, sign_in.person_id) if sign_in else None
    if admin is None or not admin.is_active or not sign_in.matches(admin.password_hash):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "This link has expired or was already used. Ask an owner for a new one.",
        )
    admin.password_hash = await hash_password_async(password)
    await session.commit()
    return admin


# For owners


async def list_admins(session: AsyncSession) -> list[AdminUser]:
    return list(await session.scalars(select(AdminUser).order_by(AdminUser.name, AdminUser.id)))


async def _others_account(session: AsyncSession, admin_id: int, me: AdminUser) -> AdminUser:
    """Someone else's account. Nobody can lock themselves out here, so there is always an
    owner left: the one who is signed in."""
    if admin_id == me.id:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "You can't do this to your own account. Ask another owner."
        )
    # Locks all owners in one order, so two of them can't remove each other at once.
    owners = await session.scalars(
        select(AdminUser)
        .where(AdminUser.role == OWNER)
        .order_by(AdminUser.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if not any(owner.id == me.id and owner.is_active for owner in owners):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "You are no longer an owner.")
    admin = await session.get(AdminUser, admin_id)
    if admin is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Admin not found.")
    return admin


def _email_taken() -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, "Another admin already uses this email.")


async def create(session: AsyncSession, data: AdminCreate) -> AdminUser:
    """Add an admin who can sign in once they chose a password with their link."""
    if await get_admin_by_email(session, str(data.email)):
        raise _email_taken()
    admin = AdminUser(
        email=str(data.email),
        name=data.name,
        role=data.role,
        # Not a hash, so no password matches it. Random, so each link is different.
        password_hash=f"!{secrets.token_hex(16)}",
    )
    session.add(admin)
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise _email_taken() from None
    return admin


async def change(
    session: AsyncSession, admin_id: int, data: AdminUpdate, me: AdminUser
) -> AdminUser:
    admin = await _others_account(session, admin_id, me)
    if data.email is not None:
        existing = await get_admin_by_email(session, str(data.email))
        if existing is not None and existing.id != admin.id:
            raise _email_taken()
        admin.email = str(data.email)
    if data.name is not None:
        admin.name = data.name
    if data.role is not None:
        admin.role = data.role
    if data.is_active is not None:
        admin.is_active = data.is_active
    await session.commit()
    return admin


async def new_password_link(session: AsyncSession, admin_id: int, me: AdminUser) -> AdminUser:
    """For an admin who forgot their password. The old one stops working at once."""
    admin = await _others_account(session, admin_id, me)
    admin.password_hash = f"!{secrets.token_hex(16)}"
    await session.commit()
    return admin


async def reset_two_step(session: AsyncSession, admin_id: int, me: AdminUser) -> AdminUser:
    admin = await _others_account(session, admin_id, me)
    two_step.turn_off(admin)
    await session.commit()
    return admin


async def remove(session: AsyncSession, admin_id: int, me: AdminUser) -> None:
    """Delete an account. What they did stays in the activity log, under their name."""
    admin = await _others_account(session, admin_id, me)
    for model in (AdminActivity, Job):
        await session.execute(update(model).where(model.admin_id == admin.id).values(admin_id=None))
    await session.execute(delete(AdminUser).where(AdminUser.id == admin.id))
    await session.commit()
