from typing import Annotated

from fastapi import APIRouter, Query, Request, Response, status

from app.constants import LIST_PAGE_MAX, TOTAL_HEADER
from app.dependencies import PageOffset, SessionDep
from app.schemas.student import (
    AdminStudentDetailOut,
    AdminStudentOut,
    StudentCorrection,
    StudentStatus,
)
from app.services import activity
from app.services import students as student_service

router = APIRouter(prefix="/admin/students", tags=["admin: students"])


@router.get("", response_model=list[AdminStudentOut])
async def list_students(
    session: SessionDep,
    response: Response,
    q: Annotated[str | None, Query(max_length=120)] = None,
    status_filter: Annotated[StudentStatus | None, Query(alias="status")] = None,
    limit: Annotated[int, Query(ge=1, le=LIST_PAGE_MAX)] = 50,
    offset: PageOffset = 0,
) -> list[AdminStudentOut]:
    """Students, newest first. ``q`` searches names and emails, a parent's included. How many
    match is in the X-Total-Count header."""
    students, total = await student_service.list_students(session, q, status_filter, limit, offset)
    response.headers[TOTAL_HEADER] = str(total)
    return students


@router.get("/{student_id}", response_model=AdminStudentDetailOut)
async def get_student(student_id: int, session: SessionDep) -> AdminStudentDetailOut:
    return await student_service.student_detail(session, student_id)


@router.patch("/{student_id}", response_model=AdminStudentDetailOut)
async def correct_student(
    student_id: int, body: StudentCorrection, request: Request, session: SessionDep
) -> AdminStudentDetailOut:
    await student_service.correct(session, student_id, body)
    if body.correct_certificates:
        activity.add_detail(request, "certificates too")
    return await student_service.student_detail(session, student_id)


@router.post("/{student_id}/block", response_model=AdminStudentDetailOut)
async def block_student(student_id: int, session: SessionDep) -> AdminStudentDetailOut:
    await student_service.set_blocked(session, student_id, True)
    return await student_service.student_detail(session, student_id)


@router.post("/{student_id}/unblock", response_model=AdminStudentDetailOut)
async def unblock_student(student_id: int, session: SessionDep) -> AdminStudentDetailOut:
    await student_service.set_blocked(session, student_id, False)
    return await student_service.student_detail(session, student_id)


@router.delete("/{student_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_student(student_id: int, session: SessionDep) -> None:
    """Delete the account for good, as the student could themselves. Payments stay."""
    await student_service.delete_account(session, student_id)
