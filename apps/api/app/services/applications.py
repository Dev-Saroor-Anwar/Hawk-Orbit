"""Applications from the Get Involved page and messages from the Contact page:
saving, emailing and managing them."""

import asyncio
from datetime import datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import Select, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.constants import (
    APPLICATION_EMAIL_RATE_LIMIT,
    APPLICATION_KEEP_DAYS,
    APPLICATION_KINDS,
    APPLICATION_RATE_LIMIT,
    APPLICATION_RATE_WINDOW_SECONDS,
    CONTACT_KIND,
)
from app.database import utcnow
from app.models import Application
from app.schemas.application import ApplicationIn, ApplicationOut, ApplicationUpdate
from app.services import jobs, rate_limit
from app.services.access import aware
from app.services.mailer import send_email
from app.services.rate_limit import Limit


def to_out(application: Application) -> ApplicationOut:
    return ApplicationOut(
        id=application.id,
        kind=application.kind,
        kind_label=APPLICATION_KINDS[application.kind],
        name=application.name,
        email=application.email,
        phone=application.phone,
        answers=application.answers or {},
        message=application.message,
        is_read=application.is_read,
        emailed=application.emailed,
        created_at=application.created_at,
        is_kept=application.is_kept,
        delete_on=delete_on(application),
    )


def delete_on(application: Application) -> datetime | None:
    """When it is cleared, see ``services/retention.py``."""
    if application.is_kept:
        return None
    counts_from = aware(application.ended_at or application.created_at)
    return counts_from + timedelta(days=APPLICATION_KEEP_DAYS)


async def check_rate_limit(visitor: str, email: str) -> None:
    """Limit how much one address sends, and more tightly how much one person sends."""
    seconds = APPLICATION_RATE_WINDOW_SECONDS
    await rate_limit.check(
        "You have sent several applications already. Please try again in a few minutes.",
        Limit(f"application {visitor} {email.lower()}", APPLICATION_EMAIL_RATE_LIMIT, seconds),
        Limit(f"application {visitor}", APPLICATION_RATE_LIMIT, seconds),
    )


async def create_application(session: AsyncSession, data: ApplicationIn) -> Application:
    """Save an application, and have it emailed to the team if email is set up."""
    application = Application(
        kind=data.kind,
        name=data.name,
        email=str(data.email),
        phone=data.phone or None,
        answers=data.answers,
        message=data.message,
    )
    session.add(application)
    if get_settings().email_enabled:
        await session.flush()
        await jobs.add(session, "application-email", {"application_id": application.id})
    await session.commit()
    await session.refresh(application)
    return application


def email_subject(application: Application) -> str:
    if application.kind == CONTACT_KIND:
        topic = (application.answers or {}).get("Topic")
        return f"New message from {application.name}" + (f": {topic}" if topic else "")
    return f"New {APPLICATION_KINDS[application.kind].lower()} application: {application.name}"


def email_body(application: Application) -> str:
    if application.kind == CONTACT_KIND:
        intro = "A new message came in from the Hawk Orbit website's contact page."
    else:
        intro = (
            f"A new {APPLICATION_KINDS[application.kind].lower()} application came in "
            "from the Hawk Orbit website."
        )
    lines = [
        intro,
        "",
        f"Name: {application.name}",
        f"Email: {application.email}",
        f"Phone: {application.phone or 'Not given'}",
    ]
    lines += [f"{label}: {value}" for label, value in (application.answers or {}).items()]
    if application.message:
        lines += ["", "Message:", application.message]
    lines += ["", "Reply to this email to answer the applicant directly."]
    return "\n".join(lines)


async def email_application(session: AsyncSession, application_id: int, key: str) -> bool:
    """Email an application to the team. The caller commits."""
    application = await session.get(Application, application_id)
    if application is None or application.emailed:
        return True
    sent = await asyncio.to_thread(
        send_email,
        to=get_settings().applications_email,
        subject=email_subject(application),
        body=email_body(application),
        reply_to=application.email,
        idempotency_key=key,
    )
    application.emailed = sent
    return sent


def _filtered(query: Select, kind: str | None, search: str | None) -> Select:
    if kind:
        query = query.where(Application.kind == kind)
    if search and search.strip():
        text = search.strip().lower()
        columns = (Application.name, Application.email, Application.phone, Application.message)
        query = query.where(
            or_(*(func.lower(column).contains(text, autoescape=True) for column in columns))
        )
    return query


async def count_applications(
    session: AsyncSession, kind: str | None = None, search: str | None = None
) -> tuple[int, int]:
    """How many applications there are, and how many of them are unread."""
    query = select(func.count(), func.count().filter(Application.is_read.is_(False)))
    query = _filtered(query.select_from(Application), kind, search)
    total, unread = (await session.execute(query)).one()
    return total, unread


async def list_applications(
    session: AsyncSession,
    kind: str | None = None,
    limit: int | None = None,
    offset: int = 0,
    search: str | None = None,
) -> list[Application]:
    query = select(Application).order_by(Application.created_at.desc(), Application.id.desc())
    query = _filtered(query, kind, search)
    return list(await session.scalars(query.limit(limit).offset(offset)))


async def get_application_or_404(session: AsyncSession, application_id: int) -> Application:
    application = await session.get(Application, application_id)
    if application is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    return application


async def update_application(
    session: AsyncSession, application_id: int, data: ApplicationUpdate
) -> Application:
    application = await get_application_or_404(session, application_id)
    if data.is_read is not None:
        application.is_read = data.is_read
    if data.is_kept is not None and data.is_kept != application.is_kept:
        application.is_kept = data.is_kept
        application.ended_at = None if data.is_kept else utcnow()
    await session.commit()
    await session.refresh(application)
    return application


async def delete_application(session: AsyncSession, application_id: int) -> None:
    application = await get_application_or_404(session, application_id)
    await session.delete(application)
    await session.commit()
