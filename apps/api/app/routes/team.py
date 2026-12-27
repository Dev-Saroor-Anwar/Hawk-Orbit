from typing import Annotated

from fastapi import APIRouter, Form, Response, UploadFile, status

from app.constants import (
    DESCRIPTION_MAX_LENGTH,
    NAME_MAX_LENGTH,
    POSITION_MAX_LENGTH,
    SITE_CACHE_SECONDS,
)
from app.dependencies import CurrentAdmin, SessionDep, UploadLimit
from app.schemas.team import TeamMemberInput, TeamMemberOut
from app.services import cache
from app.services import team as team_service

public_router = APIRouter(prefix="/team", tags=["team"])
admin_router = APIRouter(prefix="/admin/team", tags=["admin: team"])

NameField = Annotated[str, Form(max_length=NAME_MAX_LENGTH)]
DescriptionField = Annotated[str, Form(max_length=DESCRIPTION_MAX_LENGTH)]
PositionField = Annotated[str, Form(max_length=POSITION_MAX_LENGTH)]


@public_router.get("", response_model=list[TeamMemberOut])
async def list_published_team(session: SessionDep) -> Response:
    async def load() -> list[TeamMemberOut]:
        members = await team_service.list_members(session, published_only=True)
        return [team_service.to_out(member) for member in members]

    return await cache.respond("team", list[TeamMemberOut], load, seconds=SITE_CACHE_SECONDS)


@admin_router.get("", response_model=list[TeamMemberOut])
async def list_team(session: SessionDep, _: CurrentAdmin) -> list[TeamMemberOut]:
    members = await team_service.list_members(session)
    return [team_service.to_out(member) for member in members]


@admin_router.get("/{member_id}", response_model=TeamMemberOut)
async def get_team_member(member_id: int, session: SessionDep, _: CurrentAdmin) -> TeamMemberOut:
    return team_service.to_out(await team_service.get_member_or_404(session, member_id))


@admin_router.post(
    "",
    response_model=TeamMemberOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[UploadLimit],
)
async def create_team_member(
    session: SessionDep,
    _: CurrentAdmin,
    name: NameField,
    description: DescriptionField = "",
    position: PositionField = "",
    sort_order: Annotated[int, Form()] = 0,
    is_published: Annotated[bool, Form()] = True,
    photo: UploadFile | None = None,
) -> TeamMemberOut:
    data = TeamMemberInput(name, description, position, sort_order, is_published)
    member = await team_service.create_member(session, data, photo)
    return team_service.to_out(member)


@admin_router.put("/{member_id}", response_model=TeamMemberOut, dependencies=[UploadLimit])
async def update_team_member(
    member_id: int,
    session: SessionDep,
    _: CurrentAdmin,
    name: NameField,
    description: DescriptionField = "",
    position: PositionField = "",
    sort_order: Annotated[int, Form()] = 0,
    is_published: Annotated[bool, Form()] = True,
    remove_photo: Annotated[bool, Form()] = False,
    photo: UploadFile | None = None,
) -> TeamMemberOut:
    """Replace a member's details. Leaving out the photo keeps the current one."""
    data = TeamMemberInput(name, description, position, sort_order, is_published)
    member = await team_service.update_member(session, member_id, data, photo, remove_photo)
    return team_service.to_out(member)


@admin_router.delete("/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_team_member(member_id: int, session: SessionDep, _: CurrentAdmin) -> None:
    await team_service.delete_member(session, member_id)
