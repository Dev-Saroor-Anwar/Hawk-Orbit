"""What students change on their own account."""

from fastapi import APIRouter, Response, status

from app.dependencies import CurrentStudent, PasswordPlace, SessionDep, VisitorAddress
from app.routes.students import forget_student_cookie, set_student_cookie
from app.schemas.auth import PasswordChange
from app.schemas.course import StudentOut
from app.schemas.student import (
    AccountDeletion,
    ConfirmationRequest,
    ConfirmedEmail,
    ConfirmEmail,
    EmailChange,
    NameChange,
)
from app.services import learning as learning_service
from app.services import students as student_service

router = APIRouter(prefix="/students", tags=["student profile"])


@router.patch("/me", response_model=StudentOut)
async def change_name(body: NameChange, student: CurrentStudent, session: SessionDep) -> StudentOut:
    await student_service.rename(session, student, body.name)
    return learning_service.student_out(student)


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT, dependencies=[PasswordPlace])
async def change_password(
    body: PasswordChange,
    student: CurrentStudent,
    visitor: VisitorAddress,
    response: Response,
    session: SessionDep,
) -> None:
    """Set a new password. This browser stays signed in, every other one is signed out."""
    await learning_service.check_sign_in_limit(visitor, student.email)
    await student_service.change_password(
        session, student, body.current_password, body.new_password
    )
    set_student_cookie(response, await learning_service.start_session(student))


@router.post("/me/email", status_code=status.HTTP_202_ACCEPTED, dependencies=[PasswordPlace])
async def change_email(
    body: EmailChange, student: CurrentStudent, visitor: VisitorAddress, session: SessionDep
) -> None:
    """Email a link to the new address. The account changes once the link is opened."""
    await learning_service.check_sign_in_limit(visitor, student.email)
    await student_service.confirm_password(session, student, body.password)
    await student_service.request_email(session, student, str(body.email).lower(), body.language)


@router.post("/me/confirm-email", status_code=status.HTTP_202_ACCEPTED)
async def send_confirmation(
    body: ConfirmationRequest, student: CurrentStudent, session: SessionDep
) -> None:
    """Email the link for confirming the address the account has now once more."""
    await student_service.request_email(session, student, student.email, body.language)


@router.post("/confirm-email", response_model=ConfirmedEmail)
async def confirm_email(
    body: ConfirmEmail, visitor: VisitorAddress, session: SessionDep
) -> ConfirmedEmail:
    """The emailed link was opened, on any device."""
    await learning_service.check_rate_limit(visitor)
    return ConfirmedEmail(email=await student_service.confirm_email(session, body.token))


@router.post("/me/delete", status_code=status.HTTP_204_NO_CONTENT, dependencies=[PasswordPlace])
async def delete_account(
    body: AccountDeletion,
    student: CurrentStudent,
    visitor: VisitorAddress,
    response: Response,
    session: SessionDep,
) -> None:
    """Delete the account for good. Payment records stay, because the law requires them."""
    await learning_service.check_sign_in_limit(visitor, student.email)
    await student_service.confirm_password(session, student, body.password)
    await student_service.delete_account(session, student.id)
    forget_student_cookie(response)
