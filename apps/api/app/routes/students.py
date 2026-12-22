from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, Response, status

from app.config import get_settings
from app.dependencies import CurrentStudent, SessionDep
from app.schemas.course import (
    CertificateOut,
    EnrollmentStatusOut,
    ForgotPassword,
    LearnCourseOut,
    MyCourseOut,
    ResetPassword,
    StudentLogin,
    StudentOut,
    StudentSignup,
)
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


@router.post("/signup", response_model=StudentOut, status_code=status.HTTP_201_CREATED)
async def sign_up(
    body: StudentSignup, request: Request, response: Response, session: SessionDep
) -> StudentOut:
    learning_service.check_rate_limit(_visitor(request))
    student = await learning_service.sign_up(session, body.name, str(body.email), body.password)
    _set_cookie(response, learning_service.create_student_token(student))
    return learning_service.student_out(student)


@router.post("/login", response_model=StudentOut)
async def sign_in(
    body: StudentLogin, request: Request, response: Response, session: SessionDep
) -> StudentOut:
    learning_service.check_rate_limit(_visitor(request))
    student = await learning_service.sign_in(session, str(body.email), body.password)
    if student is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong email or password.")
    _set_cookie(response, learning_service.create_student_token(student))
    return learning_service.student_out(student)


@router.post("/forgot-password", status_code=status.HTTP_202_ACCEPTED)
async def forgot_password(
    body: ForgotPassword, request: Request, session: SessionDep, background: BackgroundTasks
) -> None:
    """Email a link for choosing a new password. The answer is the same whether or not
    the address has an account."""
    learning_service.check_rate_limit(_visitor(request))
    message = await learning_service.reset_email(session, str(body.email), body.language)
    if message is not None:
        background.add_task(learning_service.send_reset_email, message)


@router.post("/reset-password", response_model=StudentOut)
async def reset_password(
    body: ResetPassword, request: Request, response: Response, session: SessionDep
) -> StudentOut:
    """Set a new password with the emailed link's token, and sign the student in."""
    learning_service.check_rate_limit(_visitor(request))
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
async def my_courses(student: CurrentStudent, session: SessionDep) -> list[MyCourseOut]:
    """The signed-in student's courses, newest enrolment first."""
    return await learning_service.my_courses(session, student)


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
    """Join a free course. Paid courses answer 402 until online payment is added."""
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
