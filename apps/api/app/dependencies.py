"""FastAPI dependencies shared by the routes."""

from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import SessionLocal
from app.models import AdminUser, Student
from app.services import auth as auth_service
from app.services import learning as learning_service


async def get_session() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session


SessionDep = Annotated[AsyncSession, Depends(get_session)]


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
    student_id = learning_service.read_student_token(token) if token else None
    if student_id is None:
        raise _unauthorised()
    student = await session.get(Student, student_id)
    if student is None or not student.is_active:
        raise _unauthorised()
    return student


CurrentStudent = Annotated[Student, Depends(get_current_student)]
