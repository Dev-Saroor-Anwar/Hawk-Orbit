"""Student accounts, enrolment, lesson progress and certificates."""

import asyncio
import secrets
from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.config import get_settings
from app.constants import (
    CERTIFICATE_CODE_ALPHABET,
    CERTIFICATE_CODE_LENGTH,
    CERTIFICATE_CODE_PREFIX,
    PARENT_CODE_TOKEN_TYPE,
    PASSWORD_RESET_EMAILS_PER_HOUR,
    PASSWORD_RESET_MINUTES,
    PASSWORD_RESET_RATE_LIMIT,
    PASSWORD_RESET_TOKEN_TYPE,
    STUDENT_AUTH_RATE_LIMIT,
    STUDENT_AUTH_RATE_WINDOW_SECONDS,
    STUDENT_SIGN_IN_EMAIL_LIMIT,
    STUDENT_SIGN_IN_RATE_LIMIT,
    STUDENT_TOKEN_TYPE,
    UNCONFIRMED_SIGNUP_DAYS,
)
from app.database import utcnow
from app.models import Certificate, Course, Enrollment, LessonProgress, Student
from app.schemas.course import (
    CertificateOut,
    CourseStudentOut,
    EnrollmentStatusOut,
    LearnCourseOut,
    LearnLessonOut,
    MyCourseOut,
    ParentCodeNeeded,
    ProgressOut,
    StudentOut,
    StudentSignup,
)
from app.services import cache, jobs, parent_codes, rate_limit, sessions
from app.services.access import access_end, access_out, aware, can_renew, is_active, renew
from app.services.auth import (
    DUMMY_HASH,
    create_token,
    hash_password_async,
    password_stamp,
    read_sign_in,
    verify_password_async,
)
from app.services.courses import (
    course_out,
    get_course_by_slug,
    get_course_or_404,
    lesson_out,
)
from app.services.gallery import not_found
from app.services.mailer import send_email
from app.services.rate_limit import Limit

# Accounts


TOO_MANY_ATTEMPTS = "Too many attempts. Please wait a few minutes and try again."


def _address_limit(visitor: str) -> Limit:
    return Limit(f"student {visitor}", STUDENT_AUTH_RATE_LIMIT, STUDENT_AUTH_RATE_WINDOW_SECONDS)


async def check_rate_limit(visitor: str) -> None:
    await rate_limit.check(TOO_MANY_ATTEMPTS, _address_limit(visitor))


async def check_sign_in_limit(visitor: str, email: str) -> None:
    """Stop someone guessing one student's password, without blocking their classmates."""
    one_student = Limit(
        f"student sign-in {visitor} {email.lower()}",
        STUDENT_SIGN_IN_RATE_LIMIT,
        STUDENT_AUTH_RATE_WINDOW_SECONDS,
    )
    from_anywhere = Limit(
        f"student sign-in {email.lower()}",
        STUDENT_SIGN_IN_EMAIL_LIMIT,
        STUDENT_AUTH_RATE_WINDOW_SECONDS,
    )
    await rate_limit.check(TOO_MANY_ATTEMPTS, _address_limit(visitor), one_student, from_anywhere)


async def check_reset_limit(visitor: str) -> None:
    """Each request can email someone, so few are allowed from one address."""
    limit = Limit(
        f"password reset {visitor}", PASSWORD_RESET_RATE_LIMIT, STUDENT_AUTH_RATE_WINDOW_SECONDS
    )
    await rate_limit.check(TOO_MANY_ATTEMPTS, limit)


def student_out(student: Student) -> StudentOut:
    return StudentOut(
        id=student.id,
        name=student.name,
        email=student.email,
        confirm_email=student.email_confirmed_at is None and get_settings().can_send_email,
    )


async def start_session(student: Student) -> str:
    """A sign-in that ends early if the student signs out or their password changes."""
    lifetime = timedelta(days=get_settings().student_session_days)
    stamp = password_stamp(student.password_hash)
    session_id = await sessions.start(f"student {student.id}", lifetime)
    return create_token(student.id, STUDENT_TOKEN_TYPE, lifetime, stamp, session_id)


async def student_from_token(
    session: AsyncSession, token: str, token_type: str = STUDENT_TOKEN_TYPE
) -> Student | None:
    """The active student a token belongs to, or None if the token is invalid, has
    expired, was signed out, or was made before the student's latest password change."""
    sign_in = read_sign_in(token, token_type)
    if sign_in is None or not await sessions.is_open(
        sign_in.session_id, f"student {sign_in.person_id}"
    ):
        return None
    student = await session.get(Student, sign_in.person_id)
    if student is None or not student.is_active:
        return None
    if not sign_in.matches(student.password_hash):
        return None
    if student.awaits_parent and token_type != PARENT_CODE_TOKEN_TYPE:
        return None
    return student


async def _student_by_email(session: AsyncSession, email: str) -> Student | None:
    return await session.scalar(select(Student).where(func.lower(Student.email) == email.lower()))


async def _delete_unconfirmed(session: AsyncSession) -> None:
    """Forget students under 18 whose parent never confirmed the account."""
    await session.execute(
        delete(Student).where(
            Student.parent_email.is_not(None),
            Student.parent_confirmed_at.is_(None),
            Student.created_at < utcnow() - timedelta(days=UNCONFIRMED_SIGNUP_DAYS),
        )
    )
    await session.commit()


def _email_taken() -> HTTPException:
    return HTTPException(
        status.HTTP_409_CONFLICT,
        "An account with this email already exists. Sign in instead.",
    )


async def sign_up(session: AsyncSession, data: StudentSignup) -> Student:
    """Create an account. One for a student under 18 ``awaits_parent``: it can't be used
    until the code emailed to the parent is entered."""
    name, email = data.name.strip(), str(data.email).strip().lower()
    if not name:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Please enter your name.")
    parent_email = None
    if data.under_18:
        parent_email = str(data.parent_email or "").strip().lower()
        if not parent_email:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT,
                "Please enter your parent's or guardian's email.",
            )
        if parent_email == email:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT,
                "Your parent's email can't be the same as yours.",
            )
        parent_codes.require_email()

    await _delete_unconfirmed(session)
    existing = await _student_by_email(session, email)
    if existing is not None:
        if not existing.awaits_parent:
            raise _email_taken()
        if not data.under_18:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                "This email is waiting for a parent's code. Sign in to enter it, or contact "
                "us if you are 18 or older.",
            )
    if parent_email:
        await parent_codes.claim_email(parent_email)
    # Others can use the database connection while the password is hashed.
    await session.commit()
    password_hash = await hash_password_async(data.password)
    if existing is not None:
        # Starting again, for example to correct the parent's email.
        await session.delete(existing)
        await session.flush()
    student = Student(
        name=name,
        email=email,
        password_hash=password_hash,
        parent_email=parent_email,
        language=data.language,
    )
    session.add(student)
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise _email_taken() from None
    await session.refresh(student)
    return student


def parent_code_needed(student: Student) -> ParentCodeNeeded:
    token = create_token(
        student.id,
        PARENT_CODE_TOKEN_TYPE,
        timedelta(days=1),
        password_stamp(student.password_hash),
    )
    return ParentCodeNeeded(parent_email=student.parent_email or "", parent_code_token=token)


async def student_awaiting_parent(session: AsyncSession, token: str) -> Student:
    student = await student_from_token(session, token, PARENT_CODE_TOKEN_TYPE)
    if student is None or not student.awaits_parent:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Please sign in again.")
    return student


async def sign_in(
    session: AsyncSession, email: str, password: str, language: str | None = None
) -> Student | None:
    await _delete_unconfirmed(session)
    student = await _student_by_email(session, email)
    # Others can use the database connection while the password is checked.
    await session.commit()
    if student is None:
        await verify_password_async(password, DUMMY_HASH)
        return None
    if not student.is_active or not await verify_password_async(password, student.password_hash):
        return None
    if language and language != student.language:
        student.language = language
        await session.commit()
        await session.refresh(student)
    return student


# Forgotten passwords

RESET_EMAILS = {
    "en": (
        "Reset your Hawk Orbit password",
        "Hello {name},\n\n"
        "We received a request to reset the password for your Hawk Orbit account. "
        "Choose a new password here:\n\n"
        "{link}\n\n"
        "The link works once, for {minutes} minutes.\n\n"
        "If you didn't ask for this, ignore this email. Your password stays the same.\n\n"
        "Hawk Orbit",
    ),
    "hi": (
        "अपना हॉक ऑर्बिट पासवर्ड बदलें",
        "नमस्ते {name},\n\n"
        "हमें आपके हॉक ऑर्बिट अकाउंट का पासवर्ड बदलने का अनुरोध मिला है। "
        "नया पासवर्ड यहाँ चुनें:\n\n"
        "{link}\n\n"
        "यह लिंक एक ही बार, {minutes} मिनट तक काम करता है।\n\n"
        "अगर आपने यह अनुरोध नहीं किया, तो इस ईमेल को अनदेखा करें। "
        "आपका पासवर्ड वही रहेगा।\n\n"
        "हॉक ऑर्बिट",
    ),
    "ta": (
        "உங்கள் ஹாக் ஆர்பிட் கடவுச்சொல்லை மாற்றுங்கள்",
        "வணக்கம் {name},\n\n"
        "உங்கள் ஹாக் ஆர்பிட் கணக்கின் கடவுச்சொல்லை மாற்றுவதற்கான கோரிக்கை வந்துள்ளது. "
        "புதிய கடவுச்சொல்லை இங்கே தேர்ந்தெடுங்கள்:\n\n"
        "{link}\n\n"
        "இந்த இணைப்பு ஒருமுறை மட்டும், {minutes} நிமிடங்கள் வரை செயல்படும்.\n\n"
        "இதை நீங்கள் கேட்கவில்லையென்றால், இந்த மின்னஞ்சலைப் பொருட்படுத்த வேண்டாம். "
        "உங்கள் கடவுச்சொல் மாறாது.\n\n"
        "ஹாக் ஆர்பிட்",
    ),
    "ml": (
        "നിങ്ങളുടെ ഹോക്ക് ഓർബിറ്റ് പാസ്‌വേഡ് മാറ്റുക",
        "നമസ്കാരം {name},\n\n"
        "നിങ്ങളുടെ ഹോക്ക് ഓർബിറ്റ് അക്കൗണ്ടിന്റെ പാസ്‌വേഡ് മാറ്റാനുള്ള അഭ്യർത്ഥന ലഭിച്ചു. "
        "പുതിയ പാസ്‌വേഡ് ഇവിടെ തിരഞ്ഞെടുക്കുക:\n\n"
        "{link}\n\n"
        "ഈ ലിങ്ക് ഒരിക്കൽ മാത്രം, {minutes} മിനിറ്റ് വരെ പ്രവർത്തിക്കും.\n\n"
        "നിങ്ങൾ ഇത് ആവശ്യപ്പെട്ടിട്ടില്ലെങ്കിൽ ഈ ഇമെയിൽ അവഗണിക്കുക. "
        "നിങ്ങളുടെ പാസ്‌വേഡ് മാറില്ല.\n\n"
        "ഹോക്ക് ഓർബിറ്റ്",
    ),
    "kn": (
        "ನಿಮ್ಮ ಹಾಕ್ ಆರ್ಬಿಟ್ ಪಾಸ್‌ವರ್ಡ್ ಬದಲಿಸಿ",
        "ನಮಸ್ಕಾರ {name},\n\n"
        "ನಿಮ್ಮ ಹಾಕ್ ಆರ್ಬಿಟ್ ಖಾತೆಯ ಪಾಸ್‌ವರ್ಡ್ ಬದಲಿಸಲು ವಿನಂತಿ ಬಂದಿದೆ. "
        "ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ಅನ್ನು ಇಲ್ಲಿ ಆಯ್ಕೆಮಾಡಿ:\n\n"
        "{link}\n\n"
        "ಈ ಲಿಂಕ್ ಒಮ್ಮೆ ಮಾತ್ರ, {minutes} ನಿಮಿಷಗಳವರೆಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ.\n\n"
        "ಇದನ್ನು ನೀವು ಕೇಳಿಲ್ಲದಿದ್ದರೆ, ಈ ಇಮೇಲ್ ಅನ್ನು ನಿರ್ಲಕ್ಷಿಸಿ. "
        "ನಿಮ್ಮ ಪಾಸ್‌ವರ್ಡ್ ಬದಲಾಗುವುದಿಲ್ಲ.\n\n"
        "ಹಾಕ್ ಆರ್ಬಿಟ್",
    ),
}


async def request_reset(session: AsyncSession, email: str, language: str) -> None:
    """Have a reset link emailed to this address. Whether it has an account is only looked
    up later, in the background, so neither the answer nor its speed gives that away. After
    several requests nothing more is sent, so nobody can flood a student's inbox."""
    if not get_settings().can_send_email:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "We can't send emails right now. Please contact us and we'll help you sign in.",
        )
    limit = Limit(f"reset email {email.lower()}", PASSWORD_RESET_EMAILS_PER_HOUR, 3600)
    if await rate_limit.wait_time(limit):
        return
    await jobs.add(session, "password-reset-email", {"email": email, "language": language})
    await session.commit()


async def email_reset_link(session: AsyncSession, payload: dict, key: str) -> bool:
    """Send the link, if the address has an active account. The link is made here, so it is
    never stored and its hour starts now."""
    student = await _student_by_email(session, payload["email"])
    if student is None or not student.is_active or student.awaits_parent:
        return True
    language = payload["language"]
    token = create_token(
        student.id,
        PASSWORD_RESET_TOKEN_TYPE,
        timedelta(minutes=PASSWORD_RESET_MINUTES),
        password_stamp(student.password_hash),
    )
    # After the "#", the token never reaches server logs or other websites.
    prefix = "" if language == "en" else f"/{language}"
    link = f"{get_settings().site_url.rstrip('/')}{prefix}/account/reset-password#{token}"
    subject, body = RESET_EMAILS[language]
    return await asyncio.to_thread(
        send_email,
        to=student.email,
        subject=subject,
        body=body.format(name=student.name, link=link, minutes=PASSWORD_RESET_MINUTES),
        reply_to=get_settings().applications_email or None,
        idempotency_key=key,
    )


async def reset_password(session: AsyncSession, token: str, password: str) -> Student:
    """Set a new password from an emailed link. The change also ends the link itself and
    every sign-in made with the old password."""
    student = await student_from_token(session, token, PASSWORD_RESET_TOKEN_TYPE)
    if student is None:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "This link has expired or was already used. Ask for a new one.",
        )
    student.password_hash = await hash_password_async(password)
    # The link was emailed, so the address is theirs.
    student.email_confirmed_at = student.email_confirmed_at or utcnow()
    await session.commit()
    await session.refresh(student)
    return student


# Progress and certificates


def certificate_out(certificate: Certificate, course_slug: str | None) -> CertificateOut:
    return CertificateOut(
        code=certificate.code,
        student_name=certificate.student_name,
        course_title=certificate.course_title,
        course_outcome=certificate.course_outcome,
        course_slug=course_slug,
        issued_at=certificate.issued_at,
    )


def _new_code() -> str:
    body = "".join(
        secrets.choice(CERTIFICATE_CODE_ALPHABET) for _ in range(CERTIFICATE_CODE_LENGTH)
    )
    return f"{CERTIFICATE_CODE_PREFIX}-{body[:5]}-{body[5:]}"


async def _done_lesson_ids(session: AsyncSession, student_id: int, course: Course) -> set[int]:
    lesson_ids = [lesson.id for lesson in course.lessons]
    if not lesson_ids:
        return set()
    rows = await session.scalars(
        select(LessonProgress.lesson_id).where(
            LessonProgress.student_id == student_id, LessonProgress.lesson_id.in_(lesson_ids)
        )
    )
    return set(rows)


async def _certificate(session: AsyncSession, student_id: int, course_id: int):
    return await session.scalar(
        select(Certificate).where(
            Certificate.student_id == student_id, Certificate.course_id == course_id
        )
    )


def _progress_out(
    course: Course, enrollment: Enrollment, done: set[int], certificate: Certificate | None
) -> ProgressOut:
    published = [lesson for lesson in course.lessons if lesson.is_published]
    return ProgressOut(
        lessons_done=sum(1 for lesson in published if lesson.id in done),
        lesson_count=len(published),
        completed_at=enrollment.completed_at,
        certificate=certificate_out(certificate, course.slug) if certificate else None,
    )


async def _progress(
    session: AsyncSession, student_id: int, course: Course, enrollment: Enrollment
) -> tuple[ProgressOut, set[int]]:
    done = await _done_lesson_ids(session, student_id, course)
    certificate = await _certificate(session, student_id, course.id)
    return _progress_out(course, enrollment, done, certificate), done


async def _get_enrollment(
    session: AsyncSession, student_id: int, course_id: int
) -> Enrollment | None:
    return await session.scalar(
        select(Enrollment).where(
            Enrollment.student_id == student_id, Enrollment.course_id == course_id
        )
    )


async def _course_for_student(session: AsyncSession, student: Student, slug: str) -> Course:
    """A course the student can open: any published one, and a hidden one they joined
    before it was hidden. To everyone else a hidden course doesn't exist."""
    course = await get_course_by_slug(session, slug)
    if not course.is_published and await _get_enrollment(session, student.id, course.id) is None:
        raise not_found("Course")
    return course


async def _require_enrollment(session: AsyncSession, student: Student, course: Course):
    enrollment = await _get_enrollment(session, student.id, course.id)
    if enrollment is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Enrol in this course to watch its lessons.")
    return enrollment


def _require_active(course: Course, enrollment: Enrollment) -> None:
    if not is_active(enrollment, course=course):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Your access to this course has ended. Renew it to keep watching.",
        )


async def enrollment_status(
    session: AsyncSession, student: Student, slug: str
) -> EnrollmentStatusOut:
    course = await _course_for_student(session, student, slug)
    enrollment = await _get_enrollment(session, student.id, course.id)
    if enrollment is None:
        return EnrollmentStatusOut(enrolled=False)
    progress, _ = await _progress(session, student.id, course, enrollment)
    return EnrollmentStatusOut(
        enrolled=True, progress=progress, access=access_out(course, enrollment)
    )


async def enroll(session: AsyncSession, student: Student, slug: str) -> LearnCourseOut:
    """Enrol a student in a free course, or renew a paid one whose renewal is free.
    Enrolling twice is harmless."""
    course = await _course_for_student(session, student, slug)
    # Locked, so two clicks at once can't add the free period twice.
    enrollment = await session.scalar(
        select(Enrollment)
        .where(Enrollment.student_id == student.id, Enrollment.course_id == course.id)
        .with_for_update(of=Enrollment)
        .execution_options(populate_existing=True)
    )
    if enrollment is not None:
        free_renewal = course.is_published and course.renewal_price_inr == 0
        if free_renewal and can_renew(course, enrollment):
            renew(course, enrollment)
        await session.commit()
    else:
        if course.price_inr > 0:
            raise HTTPException(
                status.HTTP_402_PAYMENT_REQUIRED,
                "This is a paid course. Buy it to join.",
            )
        session.add(Enrollment(student_id=student.id, course_id=course.id))
        try:
            await session.commit()
        except IntegrityError:
            await session.rollback()
    await cache.forget_student(student.id)
    return await learn_course(session, student, slug)


async def learn_course(session: AsyncSession, student: Student, slug: str) -> LearnCourseOut:
    """The course with the student's progress. Once their access ends, the lessons are
    still listed, without their videos, so they can see what renewing brings back."""
    course = await _course_for_student(session, student, slug)
    enrollment = await _require_enrollment(session, student, course)
    progress, done = await _progress(session, student.id, course, enrollment)
    access = access_out(course, enrollment)
    return LearnCourseOut(
        **course_out(course).model_dump(),
        description=course.description,
        lessons=[
            LearnLessonOut(
                **lesson_out(lesson, access.active, student_id=student.id).model_dump(),
                is_done=lesson.id in done,
            )
            for lesson in course.lessons
            if lesson.is_published
        ],
        progress=progress,
        access=access,
    )


async def _issue_certificate_if_complete(
    session: AsyncSession, student: Student, course: Course, enrollment: Enrollment
) -> None:
    published = [lesson.id for lesson in course.lessons if lesson.is_published]
    if not published:
        return
    done = await _done_lesson_ids(session, student.id, course)
    if not set(published) <= done:
        return
    if enrollment.completed_at is None:
        enrollment.completed_at = utcnow()
    if await _certificate(session, student.id, course.id) is None:
        while True:
            code = _new_code()
            taken = await session.scalar(select(Certificate.id).where(Certificate.code == code))
            if taken is None:
                break
        session.add(
            Certificate(
                code=code,
                student_id=student.id,
                course_id=course.id,
                student_name=student.name,
                course_title=course.title,
                course_outcome=course.outcome or course.summary,
            )
        )
    await session.commit()


async def complete_lesson(
    session: AsyncSession, student: Student, slug: str, lesson_id: int
) -> LearnCourseOut:
    """Mark a lesson as watched. Finishing the last one issues the certificate."""
    course = await _course_for_student(session, student, slug)
    enrollment = await _require_enrollment(session, student, course)
    _require_active(course, enrollment)
    lesson = next(
        (item for item in course.lessons if item.id == lesson_id and item.is_published), None
    )
    if lesson is None:
        raise not_found("Lesson")
    # One at a time for each student, so a double click counts once.
    await session.execute(
        select(Student.id).where(Student.id == student.id).with_for_update(key_share=True)
    )
    exists = await session.scalar(
        select(LessonProgress.id).where(
            LessonProgress.student_id == student.id, LessonProgress.lesson_id == lesson.id
        )
    )
    if exists is None:
        session.add(LessonProgress(student_id=student.id, lesson_id=lesson.id))
        await session.flush()
    await _issue_certificate_if_complete(session, student, course, enrollment)
    await session.commit()
    await cache.forget_student(student.id)
    return await learn_course(session, student, slug)


async def my_courses(session: AsyncSession, student: Student) -> list[MyCourseOut]:
    """The student's courses with their progress, newest first. Lessons, progress and
    certificates are each read once for all courses, however many there are."""
    enrollments = list(
        (
            await session.scalars(
                select(Enrollment)
                .where(Enrollment.student_id == student.id)
                .options(joinedload(Enrollment.course).selectinload(Course.lessons))
                .order_by(Enrollment.created_at.desc())
            )
        ).unique()
    )
    if not enrollments:
        return []
    done = set(
        await session.scalars(
            select(LessonProgress.lesson_id).where(LessonProgress.student_id == student.id)
        )
    )
    certificates = {
        certificate.course_id: certificate
        for certificate in await session.scalars(
            select(Certificate).where(Certificate.student_id == student.id)
        )
    }
    return [
        MyCourseOut(
            course=course_out(enrollment.course),
            enrolled_at=enrollment.created_at,
            progress=_progress_out(
                enrollment.course, enrollment, done, certificates.get(enrollment.course_id)
            ),
            access=access_out(enrollment.course, enrollment),
        )
        for enrollment in enrollments
    ]


async def my_certificates(session: AsyncSession, student: Student) -> list[CertificateOut]:
    rows = await session.execute(
        select(Certificate, Course.slug)
        .outerjoin(Course, Course.id == Certificate.course_id)
        .where(Certificate.student_id == student.id)
        .order_by(Certificate.issued_at.desc())
    )
    return [certificate_out(certificate, slug) for certificate, slug in rows]


async def public_certificate(session: AsyncSession, code: str) -> CertificateOut:
    row = (
        await session.execute(
            select(Certificate, Course.slug, Course.is_published)
            .outerjoin(Course, Course.id == Certificate.course_id)
            .where(Certificate.code == code.strip().upper())
        )
    ).first()
    if row is None:
        raise not_found("Certificate")
    certificate, slug, is_published = row
    return certificate_out(certificate, slug if is_published else None)


async def count_course_students(session: AsyncSession, course_id: int) -> int:
    count = select(func.count()).select_from(Enrollment).where(Enrollment.course_id == course_id)
    return await session.scalar(count) or 0


async def course_students(
    session: AsyncSession, course_id: int, limit: int | None = None, offset: int = 0
) -> list[CourseStudentOut]:
    """Everyone enrolled in a course, or one page of them, with how far they've got. For
    the admin panel."""
    course = await get_course_or_404(session, course_id)
    lesson_ids = [lesson.id for lesson in course.lessons if lesson.is_published]
    page = (
        select(Enrollment)
        .where(Enrollment.course_id == course.id)
        .order_by(Enrollment.created_at.desc(), Enrollment.id.desc())
        .limit(limit)
        .offset(offset)
    )
    enrollments = list((await session.scalars(page)).unique())
    done_query = (
        select(LessonProgress.student_id, func.count())
        .where(LessonProgress.lesson_id.in_(lesson_ids))
        .group_by(LessonProgress.student_id)
    )
    code_query = select(Certificate.student_id, Certificate.code).where(
        Certificate.course_id == course.id
    )
    if limit is not None:
        on_page = [enrollment.student_id for enrollment in enrollments]
        done_query = done_query.where(LessonProgress.student_id.in_(on_page))
        code_query = code_query.where(Certificate.student_id.in_(on_page))
    done_counts: dict[int, int] = {}
    if lesson_ids:
        done_counts = {student_id: n for student_id, n in await session.execute(done_query)}
    code_rows = await session.execute(code_query)
    codes = {student_id: code for student_id, code in code_rows}
    return [
        CourseStudentOut(
            student_id=enrollment.student_id,
            name=enrollment.student.name,
            email=enrollment.student.email,
            enrolled_at=enrollment.created_at,
            expires_at=aware(enrollment.expires_at),
            lessons_done=done_counts.get(enrollment.student_id, 0),
            completed_at=enrollment.completed_at,
            certificate_code=codes.get(enrollment.student_id),
        )
        for enrollment in enrollments
    ]


async def grant_access(session: AsyncSession, course_id: int, email: str) -> list[CourseStudentOut]:
    """Enrol a student by hand, for example someone who paid in cash or by bank transfer.
    They need an account on the website first. Access lasts as long as a purchase would;
    for someone whose access has ended, this adds another period."""
    course = await get_course_or_404(session, course_id)
    student = await _student_by_email(session, email)
    if student is None:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            "No student account uses this email. Ask them to sign up on the website first.",
        )
    enrollment = await _get_enrollment(session, student.id, course.id)
    if enrollment is None:
        session.add(
            Enrollment(
                student_id=student.id,
                course_id=course.id,
                expires_at=access_end(course, utcnow()),
            )
        )
    elif not is_active(enrollment, course=course):
        renew(course, enrollment)
    await session.commit()
    return await course_students(session, course.id)


async def revoke_access(
    session: AsyncSession, course_id: int, student_id: int
) -> list[CourseStudentOut]:
    """Take a student out of a course. Their certificate, if any, stays valid."""
    enrollment = await _get_enrollment(session, student_id, course_id)
    if enrollment is None:
        raise not_found("Enrolment")
    await session.delete(enrollment)
    await session.commit()
    return await course_students(session, course_id)
