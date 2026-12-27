"""Gallery categories and photos, including image processing for uploads."""

import asyncio
import io
import re
import uuid
from dataclasses import asdict

from fastapi import HTTPException, UploadFile, status
from PIL import Image
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.constants import (
    GALLERY_PHOTO_FOLDER,
    GALLERY_PHOTO_MAX_SIZE,
    GALLERY_THUMB_MAX_SIZE,
    UPLOAD_FOLDER,
)
from app.models import GalleryAlbum, GalleryCategory, GalleryPhoto, Job
from app.schemas.gallery import (
    AlbumRef,
    CategoryInput,
    CategoryOut,
    CategoryRef,
    PhotoInput,
    PhotoOut,
)
from app.services import jobs, private_files
from app.services.file_cleanup import delete_later
from app.services.media import (
    Crop,
    check_image,
    check_min_size,
    check_rotation,
    delete_media,
    load_image,
    media_url,
    open_media,
    read_image,
    read_upload,
    rotate_and_crop,
    write_webp,
)

CATEGORY_ORDER = (GalleryCategory.sort_order, GalleryCategory.id)
# Newest event first, then the admin's order, then newest upload.
PHOTO_ORDER = (
    GalleryPhoto.taken_on.desc().nulls_last(),
    GalleryPhoto.sort_order,
    GalleryPhoto.id.desc(),
)


def not_found(what: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"{what} not found.")


def invalid(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=detail)


def slugify(name: str, fallback: str = "category") -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower().replace("&", " and ")).strip("-")
    return slug or fallback


# Categories


def category_out(category: GalleryCategory, photo_count: int = 0) -> CategoryOut:
    return CategoryOut(
        id=category.id,
        name=category.name,
        slug=category.slug,
        description=category.description,
        sort_order=category.sort_order,
        photo_count=photo_count,
    )


async def list_categories(session: AsyncSession, published_only: bool = False) -> list[CategoryOut]:
    """Categories with their photo counts. Public lists only count published photos."""
    count_query = select(GalleryPhoto.category_id, func.count()).group_by(GalleryPhoto.category_id)
    if published_only:
        count_query = count_query.where(GalleryPhoto.is_published.is_(True))
    counts = {category_id: count for category_id, count in await session.execute(count_query)}

    categories = await session.scalars(select(GalleryCategory).order_by(*CATEGORY_ORDER))
    result = [category_out(c, counts.get(c.id, 0)) for c in categories]
    if published_only:
        result = [c for c in result if c.photo_count > 0]
    return result


async def get_category_or_404(session: AsyncSession, category_id: int) -> GalleryCategory:
    category = await session.get(GalleryCategory, category_id)
    if category is None:
        raise not_found("Category")
    return category


async def _unique_slug(session: AsyncSession, name: str, exclude_id: int | None = None) -> str:
    base = slugify(name)
    slug, n = base, 2
    while True:
        query = select(GalleryCategory.id).where(GalleryCategory.slug == slug)
        if exclude_id is not None:
            query = query.where(GalleryCategory.id != exclude_id)
        if await session.scalar(query) is None:
            return slug
        slug, n = f"{base}-{n}", n + 1


async def _check_name_free(session: AsyncSession, name: str, exclude_id: int | None = None) -> None:
    query = select(GalleryCategory.id).where(func.lower(GalleryCategory.name) == name.lower())
    if exclude_id is not None:
        query = query.where(GalleryCategory.id != exclude_id)
    if await session.scalar(query) is not None:
        raise invalid("A category with this name already exists.")


async def create_category(session: AsyncSession, data: CategoryInput) -> GalleryCategory:
    name = data.name.strip()
    if not name:
        raise invalid("Category name is required.")
    await _check_name_free(session, name)
    category = GalleryCategory(
        name=name,
        slug=await _unique_slug(session, name),
        description=data.description.strip(),
        sort_order=data.sort_order,
    )
    session.add(category)
    await session.commit()
    await session.refresh(category)
    return category


async def update_category(
    session: AsyncSession, category_id: int, data: CategoryInput
) -> GalleryCategory:
    category = await get_category_or_404(session, category_id)
    name = data.name.strip()
    if not name:
        raise invalid("Category name is required.")
    await _check_name_free(session, name, exclude_id=category_id)
    if name != category.name:
        category.slug = await _unique_slug(session, name, exclude_id=category_id)
    category.name = name
    category.description = data.description.strip()
    category.sort_order = data.sort_order
    await session.commit()
    await session.refresh(category)
    return category


async def delete_category(session: AsyncSession, category_id: int) -> None:
    """Delete a category. Its photos stay in the gallery without a category."""
    category = await get_category_or_404(session, category_id)
    await session.execute(
        update(GalleryPhoto).where(GalleryPhoto.category_id == category_id).values(category_id=None)
    )
    await session.delete(category)
    await session.commit()


# Photos


def photo_out(photo: GalleryPhoto) -> PhotoOut:
    category = photo.category
    album = photo.album
    return PhotoOut(
        id=photo.id,
        image_url=media_url(photo.image_path) or "",
        thumb_url=media_url(photo.thumb_path) or "",
        width=photo.width,
        height=photo.height,
        thumb_width=photo.thumb_width,
        thumb_height=photo.thumb_height,
        caption=photo.caption,
        description=photo.description,
        alt_text=photo.alt_text,
        programme=photo.programme,
        taken_on=photo.taken_on,
        category=CategoryRef(id=category.id, name=category.name, slug=category.slug)
        if category
        else None,
        album=AlbumRef(id=album.id, title=album.title, slug=album.slug) if album else None,
        is_featured=photo.is_featured,
        is_published=photo.is_published,
        sort_order=photo.sort_order,
        created_at=photo.created_at,
    )


async def list_photos(
    session: AsyncSession,
    *,
    published_only: bool = False,
    category_slug: str | None = None,
    category_id: int | None = None,
    album_id: int | None = None,
    featured_only: bool = False,
    limit: int = 100,
    offset: int = 0,
) -> list[GalleryPhoto]:
    query = select(GalleryPhoto).order_by(*PHOTO_ORDER).limit(limit).offset(offset)
    if published_only:
        query = query.where(GalleryPhoto.is_published.is_(True))
    if featured_only:
        query = query.where(GalleryPhoto.is_featured.is_(True))
    if category_id is not None:
        query = query.where(GalleryPhoto.category_id == category_id)
    if album_id is not None:
        query = query.where(GalleryPhoto.album_id == album_id)
    if category_slug:
        query = query.join(GalleryPhoto.category).where(GalleryCategory.slug == category_slug)
    return list((await session.scalars(query)).unique())


async def get_photo_or_404(session: AsyncSession, photo_id: int) -> GalleryPhoto:
    # populate_existing reloads the category after an update in the same session.
    photo = await session.get(
        GalleryPhoto,
        photo_id,
        options=[joinedload(GalleryPhoto.category), joinedload(GalleryPhoto.album)],
        populate_existing=True,
    )
    if photo is None:
        raise not_found("Photo")
    return photo


async def _apply(session: AsyncSession, photo: GalleryPhoto, data: PhotoInput) -> None:
    if data.category_id is not None:
        await get_category_or_404(session, data.category_id)
    photo.category_id = data.category_id
    if data.album_id is not None and await session.get(GalleryAlbum, data.album_id) is None:
        raise not_found("Album")
    photo.album_id = data.album_id
    photo.caption = data.caption.strip()
    photo.description = data.description.strip()
    photo.alt_text = data.alt_text.strip()
    photo.programme = data.programme.strip() or None
    photo.taken_on = data.taken_on
    photo.is_featured = data.is_featured
    photo.is_published = data.is_published
    photo.sort_order = data.sort_order


async def _write_files(
    photo: GalleryPhoto, image: Image.Image, new_media: list[str] | None = None
) -> None:
    """Save the full-size and thumbnail copies of ``image`` and point ``photo`` at them.
    The paths are added to ``new_media``, so the caller can delete them if it fails."""
    new_media = new_media if new_media is not None else []

    def write() -> None:
        photo.image_path, photo.width, photo.height = write_webp(
            image, GALLERY_PHOTO_FOLDER, GALLERY_PHOTO_MAX_SIZE
        )
        new_media.append(photo.image_path)
        photo.thumb_path, photo.thumb_width, photo.thumb_height = write_webp(
            image, f"{GALLERY_PHOTO_FOLDER}/thumbs", GALLERY_THUMB_MAX_SIZE
        )
        new_media.append(photo.thumb_path)

    await asyncio.to_thread(write)


async def add_photo(
    session: AsyncSession, data: PhotoInput, file: bytes, new_media: list[str]
) -> GalleryPhoto:
    """Process an image and add it to the gallery. The caller commits, or deletes the
    files in ``new_media``."""
    image = await asyncio.to_thread(read_image, file)
    photo = GalleryPhoto()
    await _apply(session, photo, data)
    await _write_files(photo, image, new_media)
    session.add(photo)
    await session.flush()
    return photo


async def create_photo(session: AsyncSession, data: PhotoInput, upload: UploadFile) -> GalleryPhoto:
    new_media: list[str] = []
    try:
        photo = await add_photo(session, data, await read_upload(upload), new_media)
        await session.commit()
    except Exception:
        for path in new_media:
            await asyncio.to_thread(delete_media, path)
        raise
    return await get_photo_or_404(session, photo.id)


async def create_photo_later(
    session: AsyncSession, data: PhotoInput, upload: UploadFile, *, admin_id: int, key: str | None
) -> Job:
    """Check and store an upload now, and process it in a background job. With a ``key``
    sent before, the earlier job is returned and nothing is stored."""
    private_files.require()
    file = await read_upload(upload)
    check_image(file)
    # Say so now if the category or album is wrong.
    await _apply(session, GalleryPhoto(), data)
    path = f"{UPLOAD_FOLDER}/{uuid.uuid4().hex}"
    await asyncio.to_thread(private_files.save, path, io.BytesIO(file), "application/octet-stream")
    details = asdict(data) | {"taken_on": data.taken_on.isoformat() if data.taken_on else None}
    try:
        job_id, is_new = await jobs.add(
            session,
            "photo",
            {"file": path, "details": details},
            key=f"photo {admin_id} {key}" if key else None,
            admin_id=admin_id,
        )
        await session.commit()
    except Exception:
        await asyncio.to_thread(private_files.delete, path)
        raise
    if not is_new:
        await asyncio.to_thread(private_files.delete, path)
    return await jobs.get_job(session, job_id)


async def update_photo(session: AsyncSession, photo_id: int, data: PhotoInput) -> GalleryPhoto:
    photo = await get_photo_or_404(session, photo_id)
    await _apply(session, photo, data)
    await session.commit()
    return await get_photo_or_404(session, photo_id)


async def edit_photo_image(
    session: AsyncSession,
    photo_id: int,
    *,
    upload: UploadFile | None = None,
    rotate: int = 0,
    crop: Crop | None = None,
) -> GalleryPhoto:
    """Replace, rotate or crop a photo's image. Its details stay the same.

    With an upload, the new image is turned and cropped; otherwise the current one is.
    """
    check_rotation(rotate)
    if upload is None and not rotate % 360 and crop is None:
        raise invalid("Choose a new image, or turn or crop this one.")

    photo = await get_photo_or_404(session, photo_id)
    if upload is not None:
        image = await load_image(upload)
    else:
        image = await asyncio.to_thread(open_media, photo.image_path)
    image = await asyncio.to_thread(rotate_and_crop, image, rotate, crop)
    check_min_size(image)

    old_paths = (photo.image_path, photo.thumb_path)
    new_media: list[str] = []
    try:
        await _write_files(photo, image, new_media)
        await delete_later(session, media=old_paths)
        await session.commit()
    except Exception:
        for path in new_media:
            await asyncio.to_thread(delete_media, path)
        raise
    return await get_photo_or_404(session, photo_id)


async def delete_photo(session: AsyncSession, photo_id: int) -> None:
    photo = await get_photo_or_404(session, photo_id)
    paths = (photo.image_path, photo.thumb_path)
    await session.delete(photo)
    await delete_later(session, media=paths)
    await session.commit()
