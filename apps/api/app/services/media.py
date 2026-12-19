"""Saving uploaded images. Every image is checked, resized and stored as WebP."""

import io
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

from app.config import get_settings
from app.constants import ALLOWED_IMAGE_FORMATS, DEFAULT_IMAGE_MAX_SIZE, IMAGE_WEBP_QUALITY


def _bad_request(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)


async def save_image(
    upload: UploadFile, folder: str, max_size: int = DEFAULT_IMAGE_MAX_SIZE
) -> str:
    """Validate an uploaded image, resize it and save it as WebP.

    Returns the path relative to the media folder, e.g. ``team/3f2c….webp``.
    """
    settings = get_settings()
    limit = settings.max_upload_mb * 1024 * 1024
    data = await upload.read(limit + 1)
    if len(data) > limit:
        raise _bad_request(f"Photo must be smaller than {settings.max_upload_mb} MB.")
    if not data:
        raise _bad_request("The photo file is empty.")

    try:
        image = Image.open(io.BytesIO(data))
        image_format = image.format
        image.load()
    except (UnidentifiedImageError, OSError):
        raise _bad_request("Upload a JPG, PNG or WebP image.") from None
    if image_format not in ALLOWED_IMAGE_FORMATS:
        raise _bad_request("Upload a JPG, PNG or WebP image.")

    image = ImageOps.exif_transpose(image)
    if image.mode not in ("RGB", "RGBA"):
        image = image.convert("RGB")
    image.thumbnail((max_size, max_size))

    relative = Path(folder) / f"{uuid.uuid4().hex}.webp"
    target = settings.media_dir / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target, "WEBP", quality=IMAGE_WEBP_QUALITY, method=4)
    return relative.as_posix()


def delete_media(relative: str | None) -> None:
    if not relative:
        return
    media_dir = get_settings().media_dir.resolve()
    target = (media_dir / relative).resolve()
    if target.is_relative_to(media_dir) and target.is_file():
        target.unlink()


def media_url(relative: str | None) -> str | None:
    if not relative:
        return None
    return f"{get_settings().media_url_prefix}/{relative}"
