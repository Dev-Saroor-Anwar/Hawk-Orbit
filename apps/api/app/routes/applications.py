from typing import Annotated

from fastapi import APIRouter, Query, Request, Response, status

from app.constants import TOTAL_HEADER, UNREAD_HEADER
from app.dependencies import CurrentAdmin, PageLimit, PageOffset, SessionDep
from app.schemas.application import (
    ApplicationIn,
    ApplicationKind,
    ApplicationOut,
    ApplicationUpdate,
)
from app.services import applications as application_service

public_router = APIRouter(prefix="/applications", tags=["applications"])
admin_router = APIRouter(prefix="/admin/applications", tags=["admin: applications"])


@public_router.post("", status_code=status.HTTP_201_CREATED)
async def submit_application(data: ApplicationIn, request: Request, session: SessionDep) -> dict:
    """Save an application from the website and email it to the team."""
    if data.website:
        # A bot filled in the hidden field. Pretend it worked and save nothing.
        return {"ok": True}
    visitor = request.client.host if request.client else "unknown"
    await application_service.check_rate_limit(visitor, str(data.email))
    application = await application_service.create_application(session, data)
    await application_service.email_application(session, application)
    return {"ok": True}


@admin_router.get("", response_model=list[ApplicationOut])
async def list_applications(
    session: SessionDep,
    response: Response,
    _: CurrentAdmin,
    kind: Annotated[ApplicationKind | None, Query()] = None,
    limit: PageLimit = None,
    offset: PageOffset = 0,
) -> list[ApplicationOut]:
    """Applications and messages, newest first. With ``limit``, one page of them, and the
    totals in the X-Total-Count and X-Unread-Count headers."""
    if limit is not None:
        total, unread = await application_service.count_applications(session, kind)
        response.headers[TOTAL_HEADER] = str(total)
        response.headers[UNREAD_HEADER] = str(unread)
    applications = await application_service.list_applications(session, kind, limit, offset)
    return [application_service.to_out(item) for item in applications]


@admin_router.patch("/{application_id}", response_model=ApplicationOut)
async def update_application(
    application_id: int, data: ApplicationUpdate, session: SessionDep, _: CurrentAdmin
) -> ApplicationOut:
    application = await application_service.set_read(session, application_id, data.is_read)
    return application_service.to_out(application)


@admin_router.delete("/{application_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_application(application_id: int, session: SessionDep, _: CurrentAdmin) -> None:
    await application_service.delete_application(session, application_id)
