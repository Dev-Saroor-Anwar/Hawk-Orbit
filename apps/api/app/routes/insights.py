from typing import Annotated

from fastapi import APIRouter, Query, Request, Response, status

from app.constants import INSIGHTS_CACHE_SECONDS, INSIGHTS_MAX_DAYS
from app.dependencies import CurrentAdmin, SessionDep
from app.schemas.insights import PageViewIn, VisitInsights
from app.services import cache
from app.services import insights as insights_service

public_router = APIRouter(prefix="/visits", tags=["visits"])
admin_router = APIRouter(prefix="/admin/visits", tags=["admin: visits"])


@public_router.post("", status_code=status.HTTP_204_NO_CONTENT)
async def record_page_view(data: PageViewIn, request: Request, session: SessionDep) -> None:
    """Count one page load. Called by the website on every page, refreshes included."""
    ip = request.client.host if request.client else ""
    user_agent = request.headers.get("user-agent", "")
    await insights_service.record_view(session, data.path, ip, user_agent)


@admin_router.get("", response_model=VisitInsights)
async def visit_insights(
    session: SessionDep,
    _: CurrentAdmin,
    days: Annotated[int, Query(ge=1, le=INSIGHTS_MAX_DAYS)] = 30,
) -> Response:
    return await cache.respond(
        f"admin:visits:{days}",
        VisitInsights,
        lambda: insights_service.get_insights(session, days),
        seconds=INSIGHTS_CACHE_SECONDS,
    )
