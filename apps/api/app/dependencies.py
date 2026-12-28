"""FastAPI dependencies shared by the routes."""

from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Cookie, Depends, Header, HTTPException, Query, Request, params, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.constants import (
    ACTION_ADDRESS_FACTOR,
    ACTION_WINDOW_SECONDS,
    ADMIN_ROLES,
    LIST_PAGE_MAX,
    MANAGER,
    OWNER,
    UPLOAD_LIMIT,
)
from app.database import SessionLocal
from app.models import AdminUser, Student
from app.services import activity, rate_limit
from app.services import auth as auth_service
from app.services import learning as learning_service
from app.services.rate_limit import Limit


async def get_session() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session


SessionDep = Annotated[AsyncSession, Depends(get_session)]

# One page of a long list. Without a limit, the whole list is returned.
PageLimit = Annotated[int | None, Query(ge=1, le=LIST_PAGE_MAX)]
PageOffset = Annotated[int, Query(ge=0)]


def _unauthorised() -> HTTPException:
    return HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not signed in")


async def get_current_admin(
    request: Request,
    session: SessionDep,
    ho_admin_session: Annotated[str | None, Cookie()] = None,
) -> AdminUser:
    if not ho_admin_session:
        raise _unauthorised()
    admin = await auth_service.admin_from_token(session, ho_admin_session)
    if admin is None:
        raise _unauthorised()
    await activity.note_request(session, request, admin)
    return admin


CurrentAdmin = Annotated[AdminUser, Depends(get_current_admin)]


def role_allows(admin: AdminUser, role: str) -> bool:
    """Whether the admin has this role or one that may do more."""
    return admin.role in ADMIN_ROLES[: ADMIN_ROLES.index(role) + 1]


def require_role(role: str) -> params.Depends:
    async def check(admin: CurrentAdmin) -> None:
        if not role_allows(admin, role):
            raise HTTPException(
                status.HTTP_403_FORBIDDEN, "Your role doesn't allow this. Ask an owner for access."
            )

    return Depends(check)


OwnersOnly = require_role(OWNER)
# For anything that shows students' or applicants' details, or moves money.
ManagersOnly = require_role(MANAGER)


async def get_current_student(request: Request, session: SessionDep) -> Student:
    """The signed-in student, from the student session cookie."""
    token = request.cookies.get(get_settings().student_cookie_name)
    student = await learning_service.student_from_token(session, token) if token else None
    if student is None:
        raise _unauthorised()
    return student


CurrentStudent = Annotated[Student, Depends(get_current_student)]


# For sign-in, sign-up and new passwords.
PasswordPlace = Depends(auth_service.password_place)


def visitor_address(request: Request) -> str:
    return request.client.host if request.client else "unknown"


VisitorAddress = Annotated[str, Depends(visitor_address)]


async def _limit_action(name: str, count: int, person: str, address: str) -> None:
    await rate_limit.check(
        "You're doing this too often. Please wait a few minutes and try again.",
        Limit(f"{name} {person}", count, ACTION_WINDOW_SECONDS),
        Limit(f"{name} {address}", count * ACTION_ADDRESS_FACTOR, ACTION_WINDOW_SECONDS),
    )


def student_limit(name: str, count: int) -> params.Depends:
    """For a costly route: how often one student may use it."""

    async def check(student: CurrentStudent, address: VisitorAddress) -> None:
        await _limit_action(name, count, f"student {student.id}", address)

    return Depends(check)


def admin_limit(name: str, count: int) -> params.Depends:
    """For a costly route: how often one admin may use it."""

    async def check(admin: CurrentAdmin, address: VisitorAddress) -> None:
        await _limit_action(name, count, f"admin {admin.id}", address)

    return Depends(check)


UploadLimit = admin_limit("upload", UPLOAD_LIMIT)

# A random value the browser makes for one upload or export, and sends again if it has to
# repeat the request.
IdempotencyKey = Annotated[str | None, Header(min_length=8, max_length=100)]
