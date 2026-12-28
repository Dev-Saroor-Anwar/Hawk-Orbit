"""The activity log: what admins did, for owners to look back on.

Every admin request that changes something is logged by itself. ``note_request`` runs when
the admin is recognised, and ``ActivityLogMiddleware`` saves the entry once the request has
succeeded. A new route only needs its wording in ``ACTIONS``; a test checks that it is there.
Entries name courses and receipts, but students and applicants only by number.
"""

import logging
from collections.abc import Callable
from typing import Any

from fastapi import Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.constants import ACTIVITY_DETAIL_MAX_LENGTH
from app.models import (
    AdminActivity,
    AdminUser,
    Course,
    CourseCategory,
    GalleryAlbum,
    GalleryCategory,
    GalleryPhoto,
    Lesson,
    TeamMember,
)
from app.schemas.auth import ActivityOut

logger = logging.getLogger(__name__)

READ_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})

# The route's module and function: what the log says.
ACTIONS: dict[str, str] = {
    "auth.login": "Signed in",
    "auth.login_with_code": "Signed in",
    "auth.rename_me": "Changed their own name",
    "auth.change_password": "Changed their own password",
    "auth.set_password": "Chose a password with a link",
    "auth.confirm_two_step": "Turned on two-step sign-in",
    "auth.turn_off_two_step": "Turned off two-step sign-in",
    "admins.create_admin": "Added an admin",
    "admins.change_admin": "Changed an admin's account",
    "admins.make_password_link": "Made a new password link for an admin",
    "admins.reset_two_step": "Turned off an admin's two-step sign-in",
    "admins.delete_admin": "Deleted an admin's account",
    "admin_students.correct_student": "Corrected a student's details",
    "admin_students.block_student": "Blocked a student",
    "admin_students.unblock_student": "Unblocked a student",
    "admin_students.delete_student": "Deleted a student's account",
    "payments.refund_payment": "Refunded a payment",
    "payments.export_payments": "Downloaded the payments file",
    "payments.export_payments_later": "Made a payments file",
    "applications.update_application": "Changed an application",
    "applications.delete_application": "Deleted an application or message",
    "courses.create_course": "Added a course",
    "courses.update_course": "Changed a course",
    "courses.delete_course": "Deleted a course",
    "courses.create_category": "Added a course category",
    "courses.update_category": "Changed a course category",
    "courses.delete_category": "Deleted a course category",
    "courses.grant_access": "Gave a student access to a course",
    "courses.revoke_access": "Removed a student from a course",
    "courses.add_lesson": "Added a lecture",
    "courses.update_lesson": "Changed a lecture",
    "courses.delete_lesson": "Deleted a lecture",
    "courses.reorder_lessons": "Changed the order of lectures",
    "gallery.create_category": "Added a gallery category",
    "gallery.update_category": "Changed a gallery category",
    "gallery.delete_category": "Deleted a gallery category",
    "gallery.upload_photo": "Uploaded a photo",
    "gallery.upload_photo_later": "Uploaded a photo",
    "gallery.update_photo": "Changed a photo's details",
    "gallery.edit_photo_image": "Edited a photo's image",
    "gallery.delete_photo": "Deleted a photo",
    "gallery.create_album": "Added an album",
    "gallery.update_album": "Changed an album",
    "gallery.delete_album": "Deleted an album",
    "gallery.add_album_photos": "Added photos to an album",
    "gallery.remove_album_photo": "Took a photo out of an album",
    "site_images.set_site_image": "Changed a site image",
    "site_images.clear_site_image": "Removed a site image",
    "team.create_team_member": "Added a team member",
    "team.update_team_member": "Changed a team member",
    "team.delete_team_member": "Deleted a team member",
    "jobs.retry_job": "Tried a background job again",
    "jobs.dismiss_job": "Removed a background job from the list",
}
# Changes that say nothing worth keeping, such as opening the two-step setup.
NOT_LOGGED = frozenset({"auth.start_two_step"})
# Nothing changes, but personal details leave the site.
LOGGED_READS = frozenset({"payments.export_payments"})

# How to name what a route's address points at.
_TITLES: dict[str, Any] = {
    "course_id": Course.title,
    "lesson_id": Lesson.title,
    "album_id": GalleryAlbum.title,
    "photo_id": GalleryPhoto.caption,
    "member_id": TeamMember.name,
}
_NUMBERS: dict[str, Callable[[Any], str]] = {
    "payment_id": lambda number: f"receipt HO-R-{int(number):06d}",
    "student_id": lambda number: f"student no. {number}",
    "application_id": lambda number: f"no. {number}",
    "key": str,
}


async def _describe(session: AsyncSession, action: str, values: dict[str, Any]) -> str:
    """What the request is about, looked up beforehand because it may be deleted by it."""
    parts = []
    for name, value in values.items():
        title = _TITLES.get(name)
        if name == "category_id":
            title = CourseCategory.name if action.startswith("courses.") else GalleryCategory.name
        if title is not None:
            found = await session.scalar(select(title).where(title.class_.id == int(value)))
            parts.append(found or f"no. {value}")
        elif name in _NUMBERS:
            parts.append(_NUMBERS[name](value))
    return ", ".join(parts)


def _action(scope: Scope) -> str:
    endpoint = scope["endpoint"]
    return f"{endpoint.__module__.rsplit('.', 1)[-1]}.{endpoint.__name__}"


async def note_request(session: AsyncSession, request: Request, admin: AdminUser) -> None:
    """Remember who sent this request, and what for, in case it succeeds."""
    action = _action(request.scope)
    if request.method in READ_METHODS and action not in LOGGED_READS:
        return
    try:
        detail = await _describe(session, action, request.path_params)
    except ValueError:
        return  # The address holds something other than a number, so it will be refused.
    request.state.activity = {
        "admin_id": admin.id,
        "admin_name": admin.name,
        "action": action,
        "detail": detail,
    }


def add_detail(request: Request, text: str) -> None:
    """More about this request, from the route itself."""
    entry = getattr(request.state, "activity", None)
    if entry is not None:
        entry["detail"] = ", ".join(part for part in (entry["detail"], text) if part)


def skip(request: Request) -> None:
    """Leave this request out of the log."""
    request.state.activity = None


# Where entries are saved. Set when the app starts.
_sessions: Callable[[], Any] | None = None


def start(sessions: Callable[[], Any]) -> None:
    global _sessions
    _sessions = sessions


class ActivityLogMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        status = 500

        async def note_status(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
            await send(message)

        await self.app(scope, receive, note_status)
        # By now the request has given back its own database connection.
        entry = scope.get("state", {}).get("activity")
        if entry and status < 400 and entry["action"] not in NOT_LOGGED:
            await _save(entry)


async def _save(entry: dict[str, Any]) -> None:
    if _sessions is None:
        return
    entry = entry | {"detail": entry["detail"][:ACTIVITY_DETAIL_MAX_LENGTH]}
    try:
        async with _sessions() as session:
            session.add(AdminActivity(**entry))
            await session.commit()
    except Exception:
        # The change itself is done, so the admin isn't told it failed. The server log
        # keeps what the activity log missed.
        logger.exception("Could not save to the activity log: %s", entry)


# For owners


async def list_activity(
    session: AsyncSession, admin_id: int | None, area: str | None, limit: int, offset: int
) -> tuple[list[ActivityOut], int]:
    """One page of the log, newest first, and how many entries there are in all."""
    where = []
    if admin_id is not None:
        where.append(AdminActivity.admin_id == admin_id)
    if area is not None:
        where.append(AdminActivity.action.startswith(f"{area}.", autoescape=True))
    total = await session.scalar(select(func.count(AdminActivity.id)).where(*where)) or 0
    rows = await session.scalars(
        select(AdminActivity)
        .where(*where)
        .order_by(AdminActivity.created_at.desc(), AdminActivity.id.desc())
        .limit(limit)
        .offset(offset)
    )
    entries = [
        ActivityOut(
            id=row.id,
            created_at=row.created_at,
            admin_id=row.admin_id,
            admin_name=row.admin_name,
            action=row.action,
            label=ACTIONS.get(row.action, row.action),
            detail=row.detail,
        )
        for row in rows
    ]
    return entries, total
