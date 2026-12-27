"""Team members: listing, creating, editing and deleting, including their photos."""

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.constants import TEAM_PHOTO_FOLDER, TEAM_PHOTO_MAX_SIZE
from app.models import TeamMember
from app.schemas.team import TeamMemberInput, TeamMemberOut
from app.services.file_cleanup import delete_later
from app.services.media import media_url, save_image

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


def _apply(member: TeamMember, data: TeamMemberInput) -> None:
    member.name = _require_name(data.name)
    member.position = _clean(data.position)
    member.description = data.description.strip()
    member.sort_order = data.sort_order
    member.is_published = data.is_published


def _has_file(photo: UploadFile | None) -> bool:
    return photo is not None and bool(photo.filename)


async def _save_photo(photo: UploadFile) -> str:
    return await save_image(photo, TEAM_PHOTO_FOLDER, max_size=TEAM_PHOTO_MAX_SIZE)


async def list_members(session: AsyncSession, published_only: bool = False) -> list[TeamMember]:
    query = select(TeamMember).order_by(*ORDERING)
    if published_only:
        query = query.where(TeamMember.is_published.is_(True))
    return list(await session.scalars(query))


async def get_member_or_404(session: AsyncSession, member_id: int) -> TeamMember:
    member = await session.get(TeamMember, member_id)
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team member not found.")
    return member


async def create_member(
    session: AsyncSession, data: TeamMemberInput, photo: UploadFile | None
) -> TeamMember:
    member = TeamMember()
    _apply(member, data)
    if _has_file(photo):
        member.photo_path = await _save_photo(photo)
    session.add(member)
    await session.commit()
    await session.refresh(member)
    return member


async def update_member(
    session: AsyncSession,
    member_id: int,
    data: TeamMemberInput,
    photo: UploadFile | None,
    remove_photo: bool,
) -> TeamMember:
    """Replace a member's details. Leaving out the photo keeps the current one."""
    member = await get_member_or_404(session, member_id)
    _apply(member, data)

    old_photo = None
    if _has_file(photo):
        old_photo = member.photo_path
        member.photo_path = await _save_photo(photo)
    elif remove_photo:
        old_photo = member.photo_path
        member.photo_path = None

    await delete_later(session, media=[old_photo])
    await session.commit()
    await session.refresh(member)
    return member


async def delete_member(session: AsyncSession, member_id: int) -> None:
    member = await get_member_or_404(session, member_id)
    photo = member.photo_path
    await session.delete(member)
    await delete_later(session, media=[photo])
    await session.commit()
