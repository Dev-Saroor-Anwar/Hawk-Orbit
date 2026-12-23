"""Applications from the Get Involved page and messages from the Contact page:
saving, emailing and managing them."""

import asyncio
import time
from collections import defaultdict, deque

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.constants import (
    APPLICATION_EMAIL_RATE_LIMIT,
    APPLICATION_KINDS,
    APPLICATION_RATE_LIMIT,
    APPLICATION_RATE_WINDOW_SECONDS,
    CONTACT_KIND,
)
from app.models import Application
from app.schemas.application import ApplicationIn, ApplicationOut
from app.services.mailer import send_email

# Recent application times per visitor, kept in memory. Good enough for one server.
_recent: dict[str, deque[float]] = defaultdict(deque)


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
    )


def check_rate_limit(visitor: str, email: str) -> None:
    """Limit how much one address sends, and more tightly how much one person sends."""
    now = time.monotonic()
    limits = (
        (f"{visitor} {email.lower()}", APPLICATION_EMAIL_RATE_LIMIT),
        (visitor, APPLICATION_RATE_LIMIT),
    )
    for key, limit in limits:
        times = _recent[key]
        while times and now - times[0] > APPLICATION_RATE_WINDOW_SECONDS:
            times.popleft()
        if len(times) >= limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="You have sent several applications already. "
                "Please try again in a few minutes.",
            )
    for key, _ in limits:
        _recent[key].append(now)


def reset_rate_limit() -> None:
    _recent.clear()


async def create_application(session: AsyncSession, data: ApplicationIn) -> Application:
    application = Application(
        kind=data.kind,
        name=data.name,
        email=str(data.email),
        phone=data.phone or None,
        answers=data.answers,
        message=data.message,
    )
    session.add(application)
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


async def email_application(session: AsyncSession, application: Application) -> None:
    """Email an application to the team. If email isn't set up, it stays in the admin panel."""
    settings = get_settings()
    if not settings.email_enabled:
        return
    sent = await asyncio.to_thread(
        send_email,
        to=settings.applications_email,
        subject=email_subject(application),
        body=email_body(application),
        reply_to=application.email,
    )
    if sent:
        application.emailed = True
        await session.commit()
        await session.refresh(application)


async def list_applications(session: AsyncSession, kind: str | None = None) -> list[Application]:
    query = select(Application).order_by(Application.created_at.desc(), Application.id.desc())
    if kind:
        query = query.where(Application.kind == kind)
    return list(await session.scalars(query))


async def get_application_or_404(session: AsyncSession, application_id: int) -> Application:
    application = await session.get(Application, application_id)
    if application is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    return application


async def set_read(session: AsyncSession, application_id: int, is_read: bool) -> Application:
    application = await get_application_or_404(session, application_id)
    application.is_read = is_read
    await session.commit()
    await session.refresh(application)
    return application


async def delete_application(session: AsyncSession, application_id: int) -> None:
    application = await get_application_or_404(session, application_id)
    await session.delete(application)
    await session.commit()
