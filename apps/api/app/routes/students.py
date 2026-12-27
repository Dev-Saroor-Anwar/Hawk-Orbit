from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, Response, status

from app.config import get_settings
from app.constants import STUDENT_CACHE_SECONDS
from app.dependencies import CurrentStudent, SessionDep
from app.models import Student
from app.schemas.course import (
    CertificateOut,
    EnrollmentStatusOut,
    ForgotPassword,
    LearnCourseOut,
    MyCourseOut,
    ParentCodeEntry,
    ParentCodeNeeded,
    ParentCodeResend,
    ResetPassword,
    StudentLogin,
    StudentOut,
    StudentSignup,
)
from app.services import cache, parent_codes
from app.services import learning as learning_service

router = APIRouter(prefix="/students", tags=["students"])
learn_router = APIRouter(prefix="/learn", tags=["learning"])


def _set_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        settings.student_cookie_name,
        token,
        max_age=settings.student_session_days * 86400,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
    )


def _visitor(request: Request) -> str:
    return request.client.host if request.client else "unknown"


async def _email_parent(
    session: SessionDep, background: BackgroundTasks, student: Student, language: str
) -> None:
    message = await parent_codes.new_code(session, student, language)
    background.add_task(parent_codes.send_code, message)


@router.post(
    "/signup",
    response_model=StudentOut | ParentCodeNeeded,
    status_code=status.HTTP_201_CREATED,
)
async def sign_up(
    body: StudentSignup,
    request: Request,
    response: Response,
    session: SessionDep,
    background: BackgroundTasks,
) -> StudentOut | ParentCodeNeeded:
    """Create an account and sign in. For a student under 18, a code goes to the parent's
    email first, and the student is signed in once they enter it."""
    await learning_service.check_rate_limit(_visitor(request))
    student = await learning_service.sign_up(session, body)
    if student.awaits_parent:
        await _email_parent(session, background, student, body.language)
        return learning_service.parent_code_needed(student)
    _set_cookie(response, learning_service.create_student_token(student))
    return learning_service.student_out(student)


@router.post("/login", response_model=StudentOut | ParentCodeNeeded)
async def sign_in(
    body: StudentLogin, request: Request, response: Response, session: SessionDep
) -> StudentOut | ParentCodeNeeded:
    await learning_service.check_sign_in_limit(_visitor(request), str(body.email))
    student = await learning_service.sign_in(session, str(body.email), body.password)
    if student is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong email or password.")
    if student.awaits_parent:
        return learning_service.parent_code_needed(student)
    _set_cookie(response, learning_service.create_student_token(student))
    return learning_service.student_out(student)


@router.post("/parent-code", response_model=StudentOut)
async def enter_parent_code(
    body: ParentCodeEntry, request: Request, response: Response, session: SessionDep
) -> StudentOut:
    """Finish the sign-up of a student under 18 with the code their parent received."""
    await learning_service.check_rate_limit(_visitor(request))
    student = await learning_service.student_awaiting_parent(session, body.token)
    await parent_codes.confirm(session, student, body.code)
    _set_cookie(response, learning_service.create_student_token(student))
    return learning_service.student_out(student)


@router.post("/parent-code/resend", status_code=status.HTTP_202_ACCEPTED)
async def resend_parent_code(
    body: ParentCodeResend, request: Request, session: SessionDep, background: BackgroundTasks
) -> None:
    """Email the parent a new code. The one sent before stops working."""
    await learning_service.check_rate_limit(_visitor(request))
    student = await learning_service.student_awaiting_parent(session, body.token)
    parent_codes.require_email()
    await parent_codes.claim_email(student.parent_email or "")
    await _email_parent(session, background, student, body.language)


@router.post("/forgot-password", status_code=status.HTTP_202_ACCEPTED)
async def forgot_password(
    body: ForgotPassword, request: Request, session: SessionDep, background: BackgroundTasks
) -> None:
    """Email a link for choosing a new password. The answer is the same whether or not
    the address has an account."""
    await learning_service.check_reset_limit(_visitor(request))
    message = await learning_service.reset_email(session, str(body.email), body.language)
    if message is not None:
        background.add_task(learning_service.send_reset_email, message)


@router.post("/reset-password", response_model=StudentOut)
async def reset_password(
    body: ResetPassword, request: Request, response: Response, session: SessionDep
) -> StudentOut:
    """Set a new password with the emailed link's token, and sign the student in."""
    await learning_service.check_rate_limit(_visitor(request))
    student = await learning_service.reset_password(session, body.token, body.password)
    _set_cookie(response, learning_service.create_student_token(student))
    return learning_service.student_out(student)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def sign_out(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        settings.student_cookie_name,
        path="/",
        secure=settings.cookie_secure,
        httponly=True,
        samesite=settings.cookie_samesite,
    )


@router.get("/me", response_model=StudentOut)
async def me(student: CurrentStudent) -> StudentOut:
    return learning_service.student_out(student)


@learn_router.get("/courses", response_model=list[MyCourseOut])
async def my_courses(student: CurrentStudent, session: SessionDep) -> Response:
    """The signed-in student's courses, newest enrolment first."""
    return await cache.respond(
        "my-courses",
        list[MyCourseOut],
        lambda: learning_service.my_courses(session, student),
        seconds=STUDENT_CACHE_SECONDS,
        student_id=student.id,
    )


@learn_router.get("/certificates", response_model=list[CertificateOut])
async def my_certificates(student: CurrentStudent, session: SessionDep) -> list[CertificateOut]:
    return await learning_service.my_certificates(session, student)


@learn_router.get("/courses/{slug}/status", response_model=EnrollmentStatusOut)
async def enrollment_status(
    slug: str, student: CurrentStudent, session: SessionDep
) -> EnrollmentStatusOut:
    return await learning_service.enrollment_status(session, student, slug)


@learn_router.post("/courses/{slug}/enroll", response_model=LearnCourseOut)
async def enroll(slug: str, student: CurrentStudent, session: SessionDep) -> LearnCourseOut:
    """Join a free course, or renew a paid one whose renewal is free. Buying a paid
    course goes through checkout, so it answers 402 here."""
    return await learning_service.enroll(session, student, slug)


@learn_router.get("/courses/{slug}", response_model=LearnCourseOut)
async def learn_course(slug: str, student: CurrentStudent, session: SessionDep) -> LearnCourseOut:
    """The course with every lesson's video and the student's progress."""
    return await learning_service.learn_course(session, student, slug)


@learn_router.post("/courses/{slug}/lessons/{lesson_id}/complete", response_model=LearnCourseOut)
async def complete_lesson(
    slug: str, lesson_id: int, student: CurrentStudent, session: SessionDep
) -> LearnCourseOut:
    """Mark a lesson as watched. Finishing the last lesson issues the certificate."""
    return await learning_service.complete_lesson(session, student, slug, lesson_id)
