"""Deleting stored files that nothing points to any more."""

from collections.abc import Iterable

from sqlalchemy.ext.asyncio import AsyncSession

from app.services import jobs


async def delete_later(
    session: AsyncSession,
    *,
    media: Iterable[str | None] = (),
    private: Iterable[str | None] = (),
) -> None:
    """Call this before the commit that stops using the files. If that commit fails, they
    stay; if it works, they are deleted even when the storage is down at that moment."""
    payload = {
        "media": [path for path in media if path],
        "private": [path for path in private if path],
    }
    if any(payload.values()):
        await jobs.add(session, "delete-files", payload)
