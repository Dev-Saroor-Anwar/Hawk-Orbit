"""Gallery albums: named sets of photos with a description and a date, such as "Day 1"."""

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import GalleryAlbum, GalleryPhoto
from app.schemas.gallery import AlbumDetailOut, AlbumInput, AlbumOut
from app.services.gallery import invalid, not_found, photo_out, slugify

# Newest event first, then the admin's order, then newest album.
ALBUM_ORDER = (
    GalleryAlbum.event_date.desc().nulls_last(),
    GalleryAlbum.sort_order,
    GalleryAlbum.id.desc(),
)
# Inside an album photos keep the admin's order, then upload order.
ALBUM_PHOTO_ORDER = (GalleryPhoto.sort_order, GalleryPhoto.id)


def _album_out(album: GalleryAlbum, photos: list[GalleryPhoto]) -> AlbumOut:
    cover = next((p for p in photos if p.id == album.cover_photo_id), photos[0] if photos else None)
    return AlbumOut(
        id=album.id,
        title=album.title,
        slug=album.slug,
        description=album.description,
        event_date=album.event_date,
        cover_photo_id=album.cover_photo_id,
        cover=photo_out(cover) if cover else None,
        photo_count=len(photos),
        is_published=album.is_published,
        sort_order=album.sort_order,
    )


async def _album_photos(
    session: AsyncSession, album_ids: list[int], published_only: bool
) -> dict[int, list[GalleryPhoto]]:
    by_album: dict[int, list[GalleryPhoto]] = {album_id: [] for album_id in album_ids}
    if not album_ids:
        return by_album
    query = (
        select(GalleryPhoto)
        .where(GalleryPhoto.album_id.in_(album_ids))
        .order_by(*ALBUM_PHOTO_ORDER)
    )
    if published_only:
        query = query.where(GalleryPhoto.is_published.is_(True))
    for photo in (await session.scalars(query)).unique():
        by_album[photo.album_id].append(photo)
    return by_album


async def list_albums(session: AsyncSession, published_only: bool = False) -> list[AlbumOut]:
    """Albums with their cover and photo count. Public lists skip hidden and empty albums."""
    query = select(GalleryAlbum).order_by(*ALBUM_ORDER)
    if published_only:
        query = query.where(GalleryAlbum.is_published.is_(True))
    albums = list(await session.scalars(query))
    photos = await _album_photos(session, [a.id for a in albums], published_only)
    result = [_album_out(album, photos[album.id]) for album in albums]
    if published_only:
        result = [album for album in result if album.photo_count > 0]
    return result


async def _detail(
    session: AsyncSession, album: GalleryAlbum, published_only: bool
) -> AlbumDetailOut:
    photos = (await _album_photos(session, [album.id], published_only))[album.id]
    return AlbumDetailOut(
        **_album_out(album, photos).model_dump(), photos=[photo_out(p) for p in photos]
    )


async def get_album_or_404(session: AsyncSession, album_id: int) -> GalleryAlbum:
    album = await session.get(GalleryAlbum, album_id, populate_existing=True)
    if album is None:
        raise not_found("Album")
    return album


async def album_detail(session: AsyncSession, album_id: int) -> AlbumDetailOut:
    """An album with all its photos, hidden ones included, for the admin panel."""
    return await _detail(session, await get_album_or_404(session, album_id), published_only=False)


async def public_album(session: AsyncSession, slug: str) -> AlbumDetailOut:
    album = await session.scalar(
        select(GalleryAlbum).where(GalleryAlbum.slug == slug, GalleryAlbum.is_published.is_(True))
    )
    if album is None:
        raise not_found("Album")
    return await _detail(session, album, published_only=True)


async def _unique_slug(session: AsyncSession, title: str, exclude_id: int | None = None) -> str:
    base = slugify(title, fallback="album")
    slug, n = base, 2
    while True:
        query = select(GalleryAlbum.id).where(GalleryAlbum.slug == slug)
        if exclude_id is not None:
            query = query.where(GalleryAlbum.id != exclude_id)
        if await session.scalar(query) is None:
            return slug
        slug, n = f"{base}-{n}", n + 1


async def _apply(session: AsyncSession, album: GalleryAlbum, data: AlbumInput) -> None:
    title = data.title.strip()
    if not title:
        raise invalid("Album title is required.")
    if data.cover_photo_id is not None:
        in_album = await session.scalar(
            select(GalleryPhoto.id).where(
                GalleryPhoto.id == data.cover_photo_id, GalleryPhoto.album_id == album.id
            )
        )
        if in_album is None:
            raise invalid("The cover photo must be one of the album's photos.")
    if title != album.title:
        album.slug = await _unique_slug(session, title, exclude_id=album.id)
    album.title = title
    album.description = data.description.strip()
    album.event_date = data.event_date
    album.cover_photo_id = data.cover_photo_id
    album.is_published = data.is_published
    album.sort_order = data.sort_order


async def create_album(session: AsyncSession, data: AlbumInput) -> AlbumDetailOut:
    # A new album has no photos yet, so it can't have a cover.
    album = GalleryAlbum(title="")
    await _apply(session, album, AlbumInput(**{**data.__dict__, "cover_photo_id": None}))
    session.add(album)
    await session.commit()
    return await album_detail(session, album.id)


async def update_album(session: AsyncSession, album_id: int, data: AlbumInput) -> AlbumDetailOut:
    album = await get_album_or_404(session, album_id)
    await _apply(session, album, data)
    await session.commit()
    return await album_detail(session, album_id)


async def delete_album(session: AsyncSession, album_id: int) -> None:
    """Delete an album. Its photos stay in the gallery, outside any album."""
    album = await get_album_or_404(session, album_id)
    await session.execute(
        update(GalleryPhoto).where(GalleryPhoto.album_id == album_id).values(album_id=None)
    )
    await session.delete(album)
    await session.commit()


async def add_photos(session: AsyncSession, album_id: int, photo_ids: list[int]) -> AlbumDetailOut:
    """Move existing gallery photos into an album. A photo is in at most one album."""
    await get_album_or_404(session, album_id)
    ids = set(photo_ids)
    if not ids:
        raise invalid("Choose at least one photo.")
    found = set(await session.scalars(select(GalleryPhoto.id).where(GalleryPhoto.id.in_(ids))))
    if found != ids:
        raise not_found("Photo")
    await session.execute(
        update(GalleryPhoto).where(GalleryPhoto.id.in_(ids)).values(album_id=album_id)
    )
    await session.commit()
    return await album_detail(session, album_id)


async def remove_photo(session: AsyncSession, album_id: int, photo_id: int) -> AlbumDetailOut:
    """Take a photo out of an album. The photo stays in the gallery."""
    album = await get_album_or_404(session, album_id)
    result = await session.execute(
        update(GalleryPhoto)
        .where(GalleryPhoto.id == photo_id, GalleryPhoto.album_id == album_id)
        .values(album_id=None)
    )
    if result.rowcount == 0:
        raise not_found("Photo")
    if album.cover_photo_id == photo_id:
        album.cover_photo_id = None
    await session.commit()
    return await album_detail(session, album_id)
