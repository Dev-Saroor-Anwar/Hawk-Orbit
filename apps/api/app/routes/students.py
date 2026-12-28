from fastapi import APIRouter, HTTPException, Request, Response, status

from app.config import get_settings
from app.constants import STUDENT_CACHE_SECONDS, STUDENT_TOKEN_TYPE
from app.dependencies import CurrentStudent, PasswordPlace, SessionDep, VisitorAddress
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
from app.services import students as student_service
from app.services.auth import end_session

router = APIRouter(prefix="/students", tags=["students"])
learn_router = APIRouter(prefix="/learn", tags=["learning"])


def set_student_cookie(response: Response, token: str) -> None:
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


@router.post(
    "/signup",
    response_model=StudentOut | ParentCodeNeeded,
    status_code=status.HTTP_201_CREATED,
    dependencies=[PasswordPlace],
)
async def sign_up(
    body: StudentSignup,
    visitor: VisitorAddress,
    response: Response,
    session: SessionDep,
) -> StudentOut | ParentCodeNeeded:
    """Create an account and sign in. For a student under 18, a code goes to the parent's
    email first, and the student is signed in once they enter it."""
    await learning_service.check_rate_limit(visitor)
    student = await learning_service.sign_up(session, body)
    if student.awaits_parent:
        await parent_codes.request_code(session, student, body.language)
        return learning_service.parent_code_needed(student)
    await student_service.welcome(session, student)
    set_student_cookie(response, await learning_service.start_session(student))
    return learning_service.student_out(student)


@router.post("/login", response_model=StudentOut | ParentCodeNeeded, dependencies=[PasswordPlace])
async def sign_in(
    body: StudentLogin, visitor: VisitorAddress, response: Response, session: SessionDep
) -> StudentOut | ParentCodeNeeded:
    await learning_service.check_sign_in_limit(visitor, str(body.email))
    student = await learning_service.sign_in(session, str(body.email), body.password, body.language)
    if student is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong email or password.")
    if student.awaits_parent:
        return learning_service.parent_code_needed(student)
    set_student_cookie(response, await learning_service.start_session(student))
    return learning_service.student_out(student)


@router.post("/parent-code", response_model=StudentOut)
async def enter_parent_code(
    body: ParentCodeEntry, visitor: VisitorAddress, response: Response, session: SessionDep
) -> StudentOut:
    """Finish the sign-up of a student under 18 with the code their parent received."""
    await learning_service.check_rate_limit(visitor)
    student = await learning_service.student_awaiting_parent(session, body.token)
    await parent_codes.confirm(session, student, body.code)
    await student_service.welcome(session, student)
    set_student_cookie(response, await learning_service.start_session(student))
    return learning_service.student_out(student)


@router.post("/parent-code/resend", status_code=status.HTTP_202_ACCEPTED)
async def resend_parent_code(
    body: ParentCodeResend,
    visitor: VisitorAddress,
    session: SessionDep,
) -> None:
    """Email the parent a new code. The one sent before stops working."""
    await learning_service.check_rate_limit(visitor)
    student = await learning_service.student_awaiting_parent(session, body.token)
    parent_codes.require_email()
    await parent_codes.claim_email(student.parent_email or "")
    await parent_codes.request_code(session, student, body.language)


@router.post("/forgot-password", status_code=status.HTTP_202_ACCEPTED)
async def forgot_password(
    body: ForgotPassword, visitor: VisitorAddress, session: SessionDep
) -> None:
    """Email a link for choosing a new password. The answer is the same whether or not
    the address has an account."""
    await learning_service.check_reset_limit(visitor)
    await learning_service.request_reset(session, str(body.email), body.language)


@router.post("/reset-password", response_model=StudentOut, dependencies=[PasswordPlace])
async def reset_password(
    body: ResetPassword, visitor: VisitorAddress, response: Response, session: SessionDep
) -> StudentOut:
    """Set a new password with the emailed link's token, and sign the student in."""
    await learning_service.check_rate_limit(visitor)
    student = await learning_service.reset_password(session, body.token, body.password)
    set_student_cookie(response, await learning_service.start_session(student))
    return learning_service.student_out(student)


def forget_student_cookie(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        settings.student_cookie_name,
        path="/",
        secure=settings.cookie_secure,
        httponly=True,
        samesite=settings.cookie_samesite,
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def sign_out(request: Request, response: Response) -> None:
    token = request.cookies.get(get_settings().student_cookie_name)
    await end_session(token, STUDENT_TOKEN_TYPE)
    forget_student_cookie(response)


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
