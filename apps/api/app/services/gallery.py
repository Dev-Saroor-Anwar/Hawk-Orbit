"""Gallery categories and photos, including image processing for uploads."""

import re

from fastapi import HTTPException, UploadFile, status
from PIL import Image
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.constants import (
    CROP_MIN_SIZE,
    GALLERY_PHOTO_FOLDER,
    GALLERY_PHOTO_MAX_SIZE,
    GALLERY_THUMB_MAX_SIZE,
)
from app.models import GalleryAlbum, GalleryCategory, GalleryPhoto
from app.schemas.gallery import (
    AlbumRef,
    CategoryInput,
    CategoryOut,
    CategoryRef,
    PhotoInput,
    PhotoOut,
)
from app.services.media import (
    delete_media,
    load_image,
    media_url,
    open_media,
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


def _write_files(photo: GalleryPhoto, image: Image.Image) -> None:
    """Save the full-size and thumbnail copies of ``image`` and point ``photo`` at them."""
    photo.image_path, photo.width, photo.height = write_webp(
        image, GALLERY_PHOTO_FOLDER, GALLERY_PHOTO_MAX_SIZE
    )
    photo.thumb_path, photo.thumb_width, photo.thumb_height = write_webp(
        image, f"{GALLERY_PHOTO_FOLDER}/thumbs", GALLERY_THUMB_MAX_SIZE
    )


async def create_photo(session: AsyncSession, data: PhotoInput, upload: UploadFile) -> GalleryPhoto:
    image = await load_image(upload)
    photo = GalleryPhoto()
    await _apply(session, photo, data)
    _write_files(photo, image)
    session.add(photo)
    try:
        await session.commit()
    except Exception:
        delete_media(photo.image_path)
        delete_media(photo.thumb_path)
        raise
    return await get_photo_or_404(session, photo.id)


async def update_photo(session: AsyncSession, photo_id: int, data: PhotoInput) -> GalleryPhoto:
    photo = await get_photo_or_404(session, photo_id)
    await _apply(session, photo, data)
    await session.commit()
    return await get_photo_or_404(session, photo_id)


def _check_crop(crop: tuple[float, float, float, float]) -> None:
    x, y, width, height = crop
    tolerance = 0.001
    if (
        x < 0
        or y < 0
        or width <= 0
        or height <= 0
        or x + width > 1 + tolerance
        or y + height > 1 + tolerance
    ):
        raise invalid("The crop area must be inside the photo.")


async def edit_photo_image(
    session: AsyncSession,
    photo_id: int,
    *,
    upload: UploadFile | None = None,
    rotate: int = 0,
    crop: tuple[float, float, float, float] | None = None,
) -> GalleryPhoto:
    """Replace, rotate or crop a photo's image. Its details stay the same.

    With an upload, the new image is turned and cropped; otherwise the current one is.
    """
    if rotate % 90:
        raise invalid("Photos can only be turned in steps of 90 degrees.")
    if crop is not None:
        _check_crop(crop)
    if upload is None and not rotate % 360 and crop is None:
        raise invalid("Choose a new image, or turn or crop this one.")

    photo = await get_photo_or_404(session, photo_id)
    image = await load_image(upload) if upload is not None else open_media(photo.image_path)
    image = rotate_and_crop(image, rotate, crop)
    if min(image.size) < CROP_MIN_SIZE:
        raise invalid(f"The cropped photo must be at least {CROP_MIN_SIZE} pixels on each side.")

    old_paths = (photo.image_path, photo.thumb_path)
    _write_files(photo, image)
    try:
        await session.commit()
    except Exception:
        delete_media(photo.image_path)
        delete_media(photo.thumb_path)
        raise
    for path in old_paths:
        delete_media(path)
    return await get_photo_or_404(session, photo_id)


async def delete_photo(session: AsyncSession, photo_id: int) -> None:
    photo = await get_photo_or_404(session, photo_id)
    paths = (photo.image_path, photo.thumb_path)
    await session.delete(photo)
    await session.commit()
    for path in paths:
        delete_media(path)
