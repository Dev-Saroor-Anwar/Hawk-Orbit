from typing import Annotated

from fastapi import APIRouter, Query, Request, Response, status

from app.constants import TOTAL_HEADER, UNREAD_HEADER
from app.dependencies import CurrentAdmin, PageLimit, PageOffset, SessionDep, VisitorAddress
from app.schemas.application import (
    ApplicationIn,
    ApplicationKind,
    ApplicationOut,
    ApplicationUpdate,
)
from app.services import activity
from app.services import applications as application_service

public_router = APIRouter(prefix="/applications", tags=["applications"])
admin_router = APIRouter(prefix="/admin/applications", tags=["admin: applications"])


@public_router.post("", status_code=status.HTTP_201_CREATED)
async def submit_application(
    data: ApplicationIn, visitor: VisitorAddress, session: SessionDep
) -> dict:
    """Save an application from the website and email it to the team."""
    if data.website:
        # A bot filled in the hidden field. Pretend it worked and save nothing.
        return {"ok": True}
    await application_service.check_rate_limit(visitor, str(data.email))
    await application_service.create_application(session, data)
    return {"ok": True}


@admin_router.get("", response_model=list[ApplicationOut])
async def list_applications(
    session: SessionDep,
    response: Response,
    _: CurrentAdmin,
    kind: Annotated[ApplicationKind | None, Query()] = None,
    q: Annotated[str | None, Query(max_length=120)] = None,
    limit: PageLimit = None,
    offset: PageOffset = 0,
) -> list[ApplicationOut]:
    """Applications and messages, newest first. ``q`` searches names, emails, phone numbers
    and messages. With ``limit``, one page of them, and the
    totals in the X-Total-Count and X-Unread-Count headers."""
    if limit is not None:
        total, unread = await application_service.count_applications(session, kind, q)
        response.headers[TOTAL_HEADER] = str(total)
        response.headers[UNREAD_HEADER] = str(unread)
    applications = await application_service.list_applications(
        session, kind, limit, offset, search=q
    )
    return [application_service.to_out(item) for item in applications]


@admin_router.patch("/{application_id}", response_model=ApplicationOut)
async def update_application(
    application_id: int,
    data: ApplicationUpdate,
    request: Request,
    session: SessionDep,
    _: CurrentAdmin,
) -> ApplicationOut:
    """Mark as read or unread, or as taking part, which keeps it from being cleared."""
    application = await application_service.update_application(session, application_id, data)
    if data.is_kept is None:
        # Reading a message isn't worth an entry in the activity log.
        activity.skip(request)
    else:
        activity.add_detail(request, "taking part" if data.is_kept else "no longer taking part")
    return application_service.to_out(application)


@admin_router.delete("/{application_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_application(application_id: int, session: SessionDep, _: CurrentAdmin) -> None:
    await application_service.delete_application(session, application_id)
