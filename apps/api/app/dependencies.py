"""FastAPI dependencies shared by the routes."""

from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Cookie, Depends, Header, HTTPException, Query, Request, params, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.constants import ACTION_ADDRESS_FACTOR, ACTION_WINDOW_SECONDS, LIST_PAGE_MAX, UPLOAD_LIMIT
from app.database import SessionLocal
from app.models import AdminUser, Student
from app.services import auth as auth_service
from app.services import learning as learning_service
from app.services import rate_limit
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
    session: SessionDep,
    ho_admin_session: Annotated[str | None, Cookie()] = None,
) -> AdminUser:
    if not ho_admin_session:
        raise _unauthorised()
    admin_id = auth_service.read_session_token(ho_admin_session)
    if admin_id is None:
        raise _unauthorised()

    admin = await session.get(AdminUser, admin_id)
    if admin is None or not admin.is_active:
        raise _unauthorised()
    return admin


CurrentAdmin = Annotated[AdminUser, Depends(get_current_admin)]


async def get_current_student(request: Request, session: SessionDep) -> Student:
    """The signed-in student, from the student session cookie."""
    token = request.cookies.get(get_settings().student_cookie_name)
    student = await learning_service.student_from_token(session, token) if token else None
    if student is None:
        raise _unauthorised()
    return student


CurrentStudent = Annotated[Student, Depends(get_current_student)]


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
