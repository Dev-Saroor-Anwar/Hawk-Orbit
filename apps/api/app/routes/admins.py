"""Admin accounts and the activity log, for owners."""

from typing import Annotated, Literal

from fastapi import APIRouter, Query, Request, Response, status

from app.constants import ADMIN_PASSWORD_LINK_HOURS, LIST_PAGE_MAX, TOTAL_HEADER
from app.dependencies import CurrentAdmin, PageOffset, SessionDep
from app.models import AdminUser
from app.schemas.auth import (
    ActivityOut,
    AdminAccountOut,
    AdminCreate,
    AdminPasswordLink,
    AdminUpdate,
)
from app.services import activity
from app.services import admins as admin_service

router = APIRouter(prefix="/admin/admins", tags=["admin: accounts"])
activity_router = APIRouter(prefix="/admin/activity", tags=["admin: activity log"])

Area = Literal[
    "auth",
    "admins",
    "admin_students",
    "payments",
    "applications",
    "courses",
    "gallery",
    "site_images",
    "team",
    "jobs",
]


def _link(admin: AdminUser) -> AdminPasswordLink:
    return AdminPasswordLink(
        admin=AdminAccountOut.model_validate(admin),
        token=admin_service.password_link_token(admin),
        hours=ADMIN_PASSWORD_LINK_HOURS,
    )


@router.get("", response_model=list[AdminAccountOut])
async def list_admins(session: SessionDep) -> list[AdminUser]:
    return await admin_service.list_admins(session)


@router.post("", response_model=AdminPasswordLink, status_code=status.HTTP_201_CREATED)
async def create_admin(
    body: AdminCreate, request: Request, session: SessionDep
) -> AdminPasswordLink:
    """Add an admin. They choose their own password with the link in the answer."""
    admin = await admin_service.create(session, body)
    activity.add_detail(request, f"{admin.name}, {admin.role}")
    return _link(admin)


@router.patch("/{admin_id}", response_model=AdminAccountOut)
async def change_admin(
    admin_id: int, body: AdminUpdate, request: Request, me: CurrentAdmin, session: SessionDep
) -> AdminUser:
    """Correct someone's details, change their role, or turn their account off or on."""
    admin = await admin_service.change(session, admin_id, body, me)
    changes = body.model_dump(exclude_none=True)
    words = [f"{name} {changes[name]}" for name in ("role",) if name in changes]
    words += [name for name in ("name", "email") if name in changes]
    if "is_active" in changes:
        words.append("turned on" if changes["is_active"] else "turned off")
    activity.add_detail(request, f"{admin.name}: {', '.join(words)}")
    await session.refresh(admin)
    return admin


@router.post("/{admin_id}/password-link", response_model=AdminPasswordLink)
async def make_password_link(
    admin_id: int, request: Request, me: CurrentAdmin, session: SessionDep
) -> AdminPasswordLink:
    """For someone who forgot their password. Their old one stops working at once."""
    admin = await admin_service.new_password_link(session, admin_id, me)
    activity.add_detail(request, admin.name)
    return _link(admin)


@router.delete("/{admin_id}/two-step", response_model=AdminAccountOut)
async def reset_two_step(
    admin_id: int, request: Request, me: CurrentAdmin, session: SessionDep
) -> AdminUser:
    """For someone who lost both their phone and their recovery codes."""
    admin = await admin_service.reset_two_step(session, admin_id, me)
    activity.add_detail(request, admin.name)
    await session.refresh(admin)
    return admin


@router.delete("/{admin_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_admin(
    admin_id: int, request: Request, me: CurrentAdmin, session: SessionDep
) -> None:
    admin = await session.get(AdminUser, admin_id)
    name = admin.name if admin else ""
    await admin_service.remove(session, admin_id, me)
    activity.add_detail(request, name)


@activity_router.get("", response_model=list[ActivityOut])
async def list_activity(
    session: SessionDep,
    response: Response,
    admin_id: int | None = None,
    area: Annotated[Area | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=LIST_PAGE_MAX)] = 50,
    offset: PageOffset = 0,
) -> list[ActivityOut]:
    """What admins did, newest first, with how much there is in the X-Total-Count header."""
    entries, total = await activity.list_activity(session, admin_id, area, limit, offset)
    response.headers[TOTAL_HEADER] = str(total)
    return entries
