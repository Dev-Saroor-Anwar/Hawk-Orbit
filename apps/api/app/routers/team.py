from typing import Annotated

from fastapi import APIRouter, Depends, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.media import delete_media, media_url, save_image
from app.models import TeamMember
from app.schemas import TeamMemberOut
from app.security import CurrentAdmin

public_router = APIRouter(prefix="/team", tags=["team"])
admin_router = APIRouter(prefix="/admin/team", tags=["admin: team"])

Session = Annotated[AsyncSession, Depends(get_session)]
ORDERING = (TeamMember.sort_order, TeamMember.id)


def to_out(member: TeamMember) -> TeamMemberOut:
    return TeamMemberOut(
        id=member.id,
        name=member.name,
        position=member.position,
        description=member.description,
        photo_url=media_url(member.photo_path),
        sort_order=member.sort_order,
        is_published=member.is_published,
        updated_at=member.updated_at,
    )


def _clean(value: str | None) -> str | None:
    value = (value or "").strip()
    return value or None


def _require_name(name: str) -> str:
    name = name.strip()
    if not name:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="Name is required."
        )
    return name


async def _get_or_404(session: AsyncSession, member_id: int) -> TeamMember:
    member = await session.get(TeamMember, member_id)
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team member not found.")
    return member


@public_router.get("", response_model=list[TeamMemberOut])
async def list_published_team(session: Session) -> list[TeamMemberOut]:
    rows = await session.scalars(
        select(TeamMember).where(TeamMember.is_published.is_(True)).order_by(*ORDERING)
    )
    return [to_out(member) for member in rows]


@admin_router.get("", response_model=list[TeamMemberOut])
async def list_team(session: Session, _: CurrentAdmin) -> list[TeamMemberOut]:
    rows = await session.scalars(select(TeamMember).order_by(*ORDERING))
    return [to_out(member) for member in rows]


@admin_router.get("/{member_id}", response_model=TeamMemberOut)
async def get_team_member(member_id: int, session: Session, _: CurrentAdmin) -> TeamMemberOut:
    return to_out(await _get_or_404(session, member_id))


@admin_router.post("", response_model=TeamMemberOut, status_code=status.HTTP_201_CREATED)
async def create_team_member(
    session: Session,
    _: CurrentAdmin,
    name: Annotated[str, Form(max_length=120)],
    description: Annotated[str, Form(max_length=2000)] = "",
    position: Annotated[str, Form(max_length=120)] = "",
    sort_order: Annotated[int, Form()] = 0,
    is_published: Annotated[bool, Form()] = True,
    photo: UploadFile | None = None,
) -> TeamMemberOut:
    member = TeamMember(
        name=_require_name(name),
        position=_clean(position),
        description=description.strip(),
        sort_order=sort_order,
        is_published=is_published,
    )
    if photo is not None and photo.filename:
        member.photo_path = await save_image(photo, "team", max_size=800)
    session.add(member)
    await session.commit()
    await session.refresh(member)
    return to_out(member)


@admin_router.put("/{member_id}", response_model=TeamMemberOut)
async def update_team_member(
    member_id: int,
    session: Session,
    _: CurrentAdmin,
    name: Annotated[str, Form(max_length=120)],
    description: Annotated[str, Form(max_length=2000)] = "",
    position: Annotated[str, Form(max_length=120)] = "",
    sort_order: Annotated[int, Form()] = 0,
    is_published: Annotated[bool, Form()] = True,
    remove_photo: Annotated[bool, Form()] = False,
    photo: UploadFile | None = None,
) -> TeamMemberOut:
    """Replace a member's details. Leaving out the photo keeps the current one."""
    member = await _get_or_404(session, member_id)
    member.name = _require_name(name)
    member.description = description.strip()
    member.position = _clean(position)
    member.sort_order = sort_order
    member.is_published = is_published

    old_photo = None
    if photo is not None and photo.filename:
        old_photo = member.photo_path
        member.photo_path = await save_image(photo, "team", max_size=800)
    elif remove_photo:
        old_photo = member.photo_path
        member.photo_path = None

    await session.commit()
    await session.refresh(member)
    delete_media(old_photo)
    return to_out(member)


@admin_router.delete("/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_team_member(member_id: int, session: Session, _: CurrentAdmin) -> None:
    member = await _get_or_404(session, member_id)
    photo = member.photo_path
    await session.delete(member)
    await session.commit()
    delete_media(photo)
