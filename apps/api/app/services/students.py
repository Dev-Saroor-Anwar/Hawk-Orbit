"""Student accounts after sign-up: what students change themselves, what admins correct,
and deleting an account."""

import asyncio
from datetime import timedelta

import jwt
from fastapi import HTTPException, status
from sqlalchemy import Select, delete, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.constants import (
    CONFIRM_EMAIL_HOURS,
    CONFIRM_EMAIL_TOKEN_TYPE,
    CONFIRM_EMAILS_PER_HOUR,
    JWT_ALGORITHM,
)
from app.database import utcnow
from app.models import (
    Application,
    Certificate,
    Enrollment,
    LessonProgress,
    Payment,
    Student,
)
from app.schemas.student import (
    AdminStudentDetailOut,
    AdminStudentOut,
    StudentCertificateOut,
    StudentCorrection,
    StudentCourseOut,
    StudentStatus,
)
from app.services import cache, jobs, learning, payments, rate_limit
from app.services.auth import hash_password_async, password_stamp, verify_password_async
from app.services.mailer import send_email
from app.services.rate_limit import Limit
from app.services.student_emails import CONFIRM, NOTICES


def _email_taken() -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, "Another account already uses this email.")


async def _check_email_free(session: AsyncSession, email: str, student: Student) -> None:
    other = await session.scalar(
        select(Student.id).where(func.lower(Student.email) == email, Student.id != student.id)
    )
    if other is not None:
        raise _email_taken()


async def _commit_email(session: AsyncSession) -> None:
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise _email_taken() from None


# What students do themselves


async def confirm_password(session: AsyncSession, student: Student, password: str) -> None:
    """Before a change that could lock the student out, on a computer they left open."""
    hashed = student.password_hash
    # Others can use the database connection while the password is checked.
    await session.commit()
    if not await verify_password_async(password, hashed):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Your current password isn't right.")


async def rename(session: AsyncSession, student: Student, name: str) -> None:
    """Certificates already issued keep the name they were made with. An admin can correct
    them, so nobody can put someone else's name on one."""
    student.name = name
    await session.commit()


async def change_password(
    session: AsyncSession, student: Student, current: str, password: str
) -> None:
    """Set a new password. Every sign-in made with the old one ends."""
    await confirm_password(session, student, current)
    student.password_hash = await hash_password_async(password)
    await session.commit()


# Confirming an email address, at sign-up and when it changes


def _email_stamp(student: Student) -> str:
    """Changes with the password and with the email, so a used link stops working."""
    return password_stamp(f"{student.password_hash} {student.email}")


def confirm_token(student: Student, email: str) -> str:
    payload = {
        "sub": str(student.id),
        "typ": CONFIRM_EMAIL_TOKEN_TYPE,
        "exp": utcnow() + timedelta(hours=CONFIRM_EMAIL_HOURS),
        "pwd": _email_stamp(student),
        "email": email,
    }
    return jwt.encode(payload, get_settings().secret_key, algorithm=JWT_ALGORITHM)


async def _queue_confirmation(session: AsyncSession, student: Student, email: str) -> None:
    payload = {"student_id": student.id, "email": email, "language": student.language}
    await jobs.add(session, "confirm-email", payload)


async def welcome(session: AsyncSession, student: Student) -> None:
    """After sign-up: ask the student to confirm their email, if emails can be sent. They
    can use the account meanwhile."""
    if get_settings().can_send_email and student.email_confirmed_at is None:
        await _queue_confirmation(session, student, student.email)
        await session.commit()


async def request_email(session: AsyncSession, student: Student, email: str, language: str) -> None:
    """Send a link to ``email``. The account changes over once the link is opened, so a
    typing mistake can't lock the student out."""
    if not get_settings().can_send_email:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "We can't send emails right now. Please contact us and we'll change it for you.",
        )
    if email == (student.parent_email or "").lower():
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Your parent's email can't be the same as yours.",
        )
    await _check_email_free(session, email, student)
    await rate_limit.check(
        "We've sent several emails already. Please wait an hour and try again.",
        Limit(f"confirm email by {student.id}", CONFIRM_EMAILS_PER_HOUR, 3600),
        Limit(f"confirm email to {email}", CONFIRM_EMAILS_PER_HOUR, 3600),
    )
    student.language = language
    await _queue_confirmation(session, student, email)
    await session.commit()


async def email_confirmation(session: AsyncSession, payload: dict, key: str) -> bool:
    """Send the link. It is made here, so it is never stored."""
    student = await session.get(Student, payload["student_id"])
    if student is None or not student.is_active:
        return True
    language, email = payload["language"], payload["email"]
    prefix = "" if language == "en" else f"/{language}"
    site = get_settings().site_url.rstrip("/")
    # After the "#", the token never reaches server logs or other websites.
    link = f"{site}{prefix}/account/confirm-email#{confirm_token(student, email)}"
    subject, body = CONFIRM[language]
    return await asyncio.to_thread(
        send_email,
        to=email,
        subject=subject,
        body=body.format(name=student.name, link=link, hours=CONFIRM_EMAIL_HOURS),
        reply_to=get_settings().applications_email or None,
        idempotency_key=key,
    )


async def confirm_email(session: AsyncSession, token: str) -> str:
    """The link was opened, so the address is theirs. Returns the address."""
    student = None
    try:
        claims = jwt.decode(token, get_settings().secret_key, algorithms=[JWT_ALGORITHM])
        if claims.get("typ") == CONFIRM_EMAIL_TOKEN_TYPE:
            student = await _locked(session, int(claims["sub"]))
    except (jwt.InvalidTokenError, KeyError, ValueError):
        pass
    if student is not None and claims["email"] == student.email and student.email_confirmed_at:
        return student.email  # The same link again.
    if student is None or not student.is_active or claims["pwd"] != _email_stamp(student):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "This link has expired or was already used."
        )
    email, before = claims["email"], student.email
    if email != before:
        await _check_email_free(session, email, student)
        student.email = email
        await _notify(session, "email-changed", before, student)
    student.email_confirmed_at = utcnow()
    await _commit_email(session)
    return email


# Notices


async def _notify(session: AsyncSession, notice: str, to: str, student: Student) -> None:
    """Email a student about a change, in the caller's transaction."""
    if get_settings().can_send_email:
        payload = {"notice": notice, "to": to, "name": student.name, "language": student.language}
        await jobs.add(session, "student-notice", payload)


async def email_notice(payload: dict, key: str) -> bool:
    subject, body = NOTICES[payload["notice"]][payload["language"]]
    return await asyncio.to_thread(
        send_email,
        to=payload["to"],
        subject=subject,
        body=body.format(name=payload["name"]),
        reply_to=get_settings().applications_email or None,
        idempotency_key=key,
    )


# Deleting an account


async def _locked(session: AsyncSession, student_id: int) -> Student | None:
    return await session.scalar(
        select(Student)
        .where(Student.id == student_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


async def delete_account(session: AsyncSession, student_id: int) -> None:
    """Delete a student with their courses, progress and certificates. Payments stay, as
    tax and accounting law requires, with the buyer's name and email as they were."""
    # Locked, so a payment that is being recorded right now is either kept too or refused.
    student = await _locked(session, student_id)
    if student is None:
        raise _not_found()
    await session.execute(
        update(Payment)
        .where(Payment.student_id == student.id)
        .values(
            student_id=None,
            buyer_name=student.name,
            buyer_email=student.email,
            account_deleted_at=utcnow(),
        )
        .execution_options(synchronize_session=False)
    )
    for model in (LessonProgress, Certificate, Enrollment):
        await session.execute(delete(model).where(model.student_id == student.id))
    await _notify(session, "account-deleted", student.email, student)
    await session.execute(delete(Student).where(Student.id == student.id))
    await session.commit()
    await cache.forget_student(student_id)


# For admins


def _not_found() -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, "Student not found.")


def _state(student: Student) -> StudentStatus:
    if student.awaits_parent:
        return "waiting"
    return "active" if student.is_active else "blocked"


_WAITING = Student.parent_email.is_not(None) & Student.parent_confirmed_at.is_(None)


def _filtered(query: Select, search: str | None, state: StudentStatus | None) -> Select:
    if search and search.strip():
        text = search.strip().lower()
        query = query.where(
            or_(
                func.lower(Student.name).contains(text, autoescape=True),
                func.lower(Student.email).contains(text, autoescape=True),
                func.lower(Student.parent_email).contains(text, autoescape=True),
            )
        )
    if state == "waiting":
        query = query.where(_WAITING)
    elif state == "blocked":
        query = query.where(Student.is_active.is_(False), ~_WAITING)
    elif state == "active":
        query = query.where(Student.is_active.is_(True), ~_WAITING)
    return query


def _student_fields(student: Student) -> dict:
    return {
        "id": student.id,
        "name": student.name,
        "email": student.email,
        "email_confirmed": student.email_confirmed_at is not None,
        "status": _state(student),
        "joined_at": student.created_at,
    }


async def list_students(
    session: AsyncSession, search: str | None, state: StudentStatus | None, limit: int, offset: int
) -> tuple[list[AdminStudentOut], int]:
    """One page of students, newest first, and how many match in all."""
    total = await session.scalar(_filtered(select(func.count(Student.id)), search, state)) or 0
    courses = (
        select(func.count(Enrollment.id))
        .where(Enrollment.student_id == Student.id)
        .correlate(Student)
        .scalar_subquery()
    )
    certificates = (
        select(func.count(Certificate.id))
        .where(Certificate.student_id == Student.id)
        .correlate(Student)
        .scalar_subquery()
    )
    rows = await session.execute(
        _filtered(select(Student, courses, certificates), search, state)
        .order_by(Student.created_at.desc(), Student.id.desc())
        .limit(limit)
        .offset(offset)
    )
    students = [
        AdminStudentOut(**_student_fields(student), course_count=n, certificate_count=m)
        for student, n, m in rows
    ]
    return students, total


async def get_student(session: AsyncSession, student_id: int) -> Student:
    student = await session.get(Student, student_id)
    if student is None:
        raise _not_found()
    return student


async def student_detail(session: AsyncSession, student_id: int) -> AdminStudentDetailOut:
    """Everything the site holds about one student, which is also the answer to someone who
    asks what we know about them."""
    student = await get_student(session, student_id)
    my_courses = await learning.my_courses(session, student)
    certificates = await session.scalars(
        select(Certificate)
        .where(Certificate.student_id == student.id)
        .order_by(Certificate.issued_at.desc())
    )
    applications = await session.scalar(
        select(func.count(Application.id)).where(
            func.lower(Application.email) == student.email.lower()
        )
    )
    return AdminStudentDetailOut(
        **_student_fields(student),
        parent_email=student.parent_email,
        parent_confirmed_at=student.parent_confirmed_at,
        language=student.language,
        courses=[
            StudentCourseOut(
                course_id=item.course.id,
                title=item.course.title,
                enrolled_at=item.enrolled_at,
                expires_at=item.access.expires_at,
                active=item.access.active,
                lessons_done=item.progress.lessons_done,
                lesson_count=item.progress.lesson_count,
            )
            for item in my_courses
        ],
        certificates=[
            StudentCertificateOut.model_validate(item, from_attributes=True)
            for item in certificates
        ],
        payments=await payments.payments_of(session, student.id),
        application_count=applications or 0,
    )


async def correct(session: AsyncSession, student_id: int, data: StudentCorrection) -> None:
    """Correct a student's details for them, after checking who is asking."""
    student = await _locked(session, student_id)
    if student is None:
        raise _not_found()
    email = str(data.email).lower()
    if email != student.email.lower():
        await _check_email_free(session, email, student)
        await _notify(session, "email-changed", student.email, student)
        student.email = email
        student.email_confirmed_at = None
    student.name = data.name
    if data.correct_certificates:
        await session.execute(
            update(Certificate)
            .where(Certificate.student_id == student.id)
            .values(student_name=data.name)
            .execution_options(synchronize_session=False)
        )
    await _commit_email(session)
    await cache.forget_student(student_id)


async def set_blocked(session: AsyncSession, student_id: int, blocked: bool) -> None:
    """A blocked student is signed out everywhere at once and can't sign in. Everything they
    have stays, and their certificates can still be checked."""
    student = await get_student(session, student_id)
    student.is_active = not blocked
    await session.commit()
