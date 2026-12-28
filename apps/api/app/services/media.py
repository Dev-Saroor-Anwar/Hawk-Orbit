"""Saving uploaded images. Every image is checked, resized and stored as WebP.

Reading, resizing and storing take a while, so async code runs them in a thread."""

import asyncio
import io
import uuid

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

from app.config import get_settings
from app.constants import (
    ALLOWED_IMAGE_FORMATS,
    CROP_MIN_SIZE,
    DEFAULT_IMAGE_MAX_SIZE,
    IMAGE_MAX_PIXELS,
    IMAGE_WEBP_QUALITY,
    JPEG_MAX_PIXELS,
)
from app.services.storage import get_storage

Crop = tuple[float, float, float, float]


def _bad_request(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)


async def read_upload(upload: UploadFile) -> bytes:
    """An uploaded photo's bytes, within the size limit."""
    settings = get_settings()
    limit = settings.max_upload_mb * 1024 * 1024
    data = await upload.read(limit + 1)
    if len(data) > limit:
        raise _bad_request(f"Photo must be smaller than {settings.max_upload_mb} MB.")
    if not data:
        raise _bad_request("The photo file is empty.")
    return data


def check_image(data: bytes) -> None:
    """Refuse what isn't a JPG, PNG or WebP image, by its first bytes. This is quick; only
    ``read_image`` finds a damaged file. Refuses ones too large to open as well."""
    try:
        with Image.open(io.BytesIO(data)) as image:
            image_format = image.format
            pixels = image.width * image.height
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise _bad_request("Upload a JPG, PNG or WebP image.") from None
    if image_format not in ALLOWED_IMAGE_FORMATS:
        raise _bad_request("Upload a JPG, PNG or WebP image.")
    most = JPEG_MAX_PIXELS if image_format == "JPEG" else IMAGE_MAX_PIXELS
    if pixels > most:
        raise _bad_request(
            f"Photo has too many pixels. The most is {most // 1_000_000} megapixels. "
            "Make it smaller and try again."
        )


def read_image(data: bytes) -> Image.Image:
    check_image(data)
    try:
        image = Image.open(io.BytesIO(data))
        if image.width * image.height > IMAGE_MAX_PIXELS:
            image.draft("RGB", (image.width // 2, image.height // 2))
        image.load()
    except (UnidentifiedImageError, OSError):
        raise _bad_request("Upload a JPG, PNG or WebP image.") from None

    # In place, because a copy of a large photo takes a lot of memory.
    ImageOps.exif_transpose(image, in_place=True)
    if image.mode not in ("RGB", "RGBA"):
        image = image.convert("RGB")
    return image


async def load_image(upload: UploadFile) -> Image.Image:
    """Read an upload, check it is a real JPG, PNG or WebP within the size limit, and open it."""
    return await asyncio.to_thread(read_image, await read_upload(upload))


def open_media(relative: str, missing: str = "Image file not found.") -> Image.Image:
    """Open an image already saved in media storage."""
    data = get_storage().read(relative)
    if data is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=missing)
    try:
        with Image.open(io.BytesIO(data)) as image:
            image.load()
            return image.copy()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=missing) from None


# Clockwise turns, as the admin panel names them.
_ROTATIONS = {
    90: Image.Transpose.ROTATE_270,
    180: Image.Transpose.ROTATE_180,
    270: Image.Transpose.ROTATE_90,
}


def _invalid(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=detail)


def parse_crop(
    x: float | None, y: float | None, width: float | None, height: float | None
) -> Crop | None:
    """Turn the four crop form fields into a crop, refusing partial or out-of-bounds ones."""
    parts = (x, y, width, height)
    if all(part is None for part in parts):
        return None
    if any(part is None for part in parts):
        raise _invalid("Send all four crop values, or none.")
    crop = (float(x), float(y), float(width), float(height))  # type: ignore[arg-type]
    tolerance = 0.001
    if (
        crop[0] < 0
        or crop[1] < 0
        or crop[2] <= 0
        or crop[3] <= 0
        or crop[0] + crop[2] > 1 + tolerance
        or crop[1] + crop[3] > 1 + tolerance
    ):
        raise _invalid("The crop area must be inside the photo.")
    return crop


def check_rotation(rotate: int) -> None:
    if rotate % 90:
        raise _invalid("Photos can only be turned in steps of 90 degrees.")


def check_min_size(image: Image.Image) -> None:
    if min(image.size) < CROP_MIN_SIZE:
        raise _invalid(f"The cropped photo must be at least {CROP_MIN_SIZE} pixels on each side.")


def rotate_and_crop(image: Image.Image, rotate: int = 0, crop: Crop | None = None) -> Image.Image:
    """Turn ``image`` clockwise by ``rotate`` degrees, then crop it.

    ``crop`` is (x, y, width, height) as fractions of the turned image, from 0 to 1.
    """
    if rotate % 360:
        image = image.transpose(_ROTATIONS[rotate % 360])
    if crop is not None:
        x, y, width, height = crop
        left, top = round(x * image.width), round(y * image.height)
        right = min(image.width, round((x + width) * image.width))
        bottom = min(image.height, round((y + height) * image.height))
        image = image.crop((left, top, right, bottom))
    return image


def write_webp(image: Image.Image, folder: str, max_size: int) -> tuple[str, int, int]:
    """Save a resized WebP copy of ``image``. Returns its relative path, width and height."""
    # Not Image.thumbnail, which would need a copy at full size first.
    larger = max(image.size) > max_size
    copy = ImageOps.contain(image, (max_size, max_size)) if larger else image
    relative = f"{folder.strip('/')}/{uuid.uuid4().hex}.webp"
    buffer = io.BytesIO()
    copy.save(buffer, "WEBP", quality=IMAGE_WEBP_QUALITY, method=4)
    get_storage().save(relative, buffer.getvalue(), "image/webp")
    return relative, copy.width, copy.height


async def save_image(
    upload: UploadFile, folder: str, max_size: int = DEFAULT_IMAGE_MAX_SIZE
) -> str:
    """Validate an uploaded image, resize it and save it as WebP.

    Returns the path relative to the media root, e.g. ``team/3f2c….webp``.
    """
    image = await load_image(upload)
    path, _, _ = await asyncio.to_thread(write_webp, image, folder, max_size)
    return path


def delete_media(relative: str | None) -> None:
    if relative:
        get_storage().delete(relative)


def media_url(relative: str | None) -> str | None:
    """The address of a stored file: ``/media/…`` locally, or a full bucket URL."""
    if not relative:
        return None
    return get_storage().url(relative)
