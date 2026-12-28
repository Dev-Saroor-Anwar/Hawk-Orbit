from fastapi import APIRouter

from app.constants import MANAGER
from app.dependencies import CurrentAdmin, SessionDep, role_allows
from app.routes.jobs import EDITOR_KINDS
from app.schemas.overview import OverviewOut
from app.services import overview as overview_service

router = APIRouter(prefix="/admin/overview", tags=["admin: overview"])


@router.get("", response_model=OverviewOut)
async def overview(session: SessionDep, admin: CurrentAdmin) -> OverviewOut:
    """The numbers on the first page. Editors get the ones without people or money."""
    return await overview_service.get_overview(
        session, admin, with_people=role_allows(admin, MANAGER), job_kinds=EDITOR_KINDS
    )
