"""Images for fixed spots on the website (homepage hero and so on)."""

from fastapi import HTTPException, UploadFile, status
from PIL import Image
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.constants import SITE_IMAGE_FOLDER, SITE_IMAGE_MAX_SIZE, SITE_IMAGE_SLOTS
from app.models import GalleryPhoto, SiteImage
from app.schemas.site_image import SiteImageOut, SiteImageSlotOut
from app.services.media import (
    Crop,
    check_min_size,
    check_rotation,
    delete_media,
    load_image,
    media_url,
    open_media,
    rotate_and_crop,
    write_webp,
)


def _check_slot(key: str) -> None:
    if key not in SITE_IMAGE_SLOTS:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unknown image spot.")


def image_out(image: SiteImage) -> SiteImageOut:
    return SiteImageOut(
        url=media_url(image.image_path) or "",
        width=image.width,
        height=image.height,
        alt_text=image.alt_text,
    )


async def _all(session: AsyncSession) -> dict[str, SiteImage]:
    rows = await session.scalars(select(SiteImage))
    return {row.key: row for row in rows if row.key in SITE_IMAGE_SLOTS}


async def public_images(session: AsyncSession) -> dict[str, SiteImageOut]:
    return {key: image_out(image) for key, image in (await _all(session)).items()}


def _slot_out(key: str, image: SiteImage | None) -> SiteImageSlotOut:
    page, section, label, aspect = SITE_IMAGE_SLOTS[key]
    return SiteImageSlotOut(
        key=key,
        page=page,
        section=section,
        label=label,
        aspect=aspect,
        image=image_out(image) if image else None,
        updated_at=image.updated_at if image else None,
    )


async def list_slots(session: AsyncSession) -> list[SiteImageSlotOut]:
    images = await _all(session)
    return [_slot_out(key, images.get(key)) for key in SITE_IMAGE_SLOTS]


async def _open_gallery_image(session: AsyncSession, photo_id: int) -> tuple[Image.Image, str]:
    photo = await session.get(GalleryPhoto, photo_id)
    if photo is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Gallery photo not found."
        )
    path = get_settings().media_dir / photo.image_path
    try:
        with Image.open(path) as source:
            image = source.copy()
    except OSError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="That gallery photo's file is missing."
        ) from None
    return image, photo.alt_text or photo.caption


async def set_image(
    session: AsyncSession,
    key: str,
    *,
    alt_text: str | None,
    upload: UploadFile | None = None,
    gallery_photo_id: int | None = None,
    rotate: int = 0,
    crop: Crop | None = None,
) -> SiteImageSlotOut:
    """Set a spot's image from an upload or a gallery photo, or only update its alt text.

    ``rotate`` (clockwise degrees) and ``crop`` apply to the new image, or to the current
    one when no new image is given.
    """
    _check_slot(key)
    check_rotation(rotate)
    current = await session.get(SiteImage, key)

    new_image: Image.Image | None = None
    fallback_alt = ""
    if upload is not None and upload.filename:
        new_image = await load_image(upload)
    elif gallery_photo_id is not None:
        new_image, fallback_alt = await _open_gallery_image(session, gallery_photo_id)

    editing = bool(rotate % 360) or crop is not None
    replacing = new_image is not None
    if new_image is None and current is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Choose an image for this spot first.",
        )
    if new_image is None and editing:
        new_image = open_media(current.image_path)
    if new_image is not None and editing:
        new_image = rotate_and_crop(new_image, rotate, crop)
        check_min_size(new_image)

    old_path = None
    if new_image is not None:
        path, width, height = write_webp(new_image, SITE_IMAGE_FOLDER, SITE_IMAGE_MAX_SIZE)
        if current is None:
            current = SiteImage(key=key, image_path=path, width=width, height=height)
            session.add(current)
        else:
            old_path = current.image_path
            current.image_path, current.width, current.height = path, width, height
        if alt_text is None and replacing:
            alt_text = fallback_alt

    if alt_text is not None:
        current.alt_text = alt_text.strip()

    await session.commit()
    await session.refresh(current)
    delete_media(old_path)
    return _slot_out(key, current)


async def clear_image(session: AsyncSession, key: str) -> None:
    """Remove a spot's image so the website shows its placeholder again."""
    _check_slot(key)
    current = await session.get(SiteImage, key)
    if current is None:
        return
    path = current.image_path
    await session.delete(current)
    await session.commit()
    delete_media(path)
