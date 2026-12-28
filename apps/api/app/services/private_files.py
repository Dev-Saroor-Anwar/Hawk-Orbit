"""Files that are never public: lecture videos, photos waiting to be processed and
exports. Locally they are in PRIVATE_MEDIA_DIR, which the API never serves as static files,
and in production in S3_PRIVATE_BUCKET, a bucket with public access off."""

import shutil
from pathlib import Path
from typing import BinaryIO

from fastapi import HTTPException, status

from app.config import get_settings
from app.services.storage import s3_client


def require() -> None:
    if not get_settings().private_storage_enabled:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "The server has no private storage for this yet (S3_PRIVATE_BUCKET).",
        )


def _root() -> Path:
    return get_settings().private_media_dir.resolve()


def local_path(relative: str) -> Path | None:
    root = _root()
    target = (root / relative).resolve()
    return target if target.is_relative_to(root) and target.is_file() else None


def save(relative: str, source: BinaryIO, content_type: str) -> None:
    settings = get_settings()
    if settings.media_storage == "s3":
        s3_client(settings, private=True).upload_fileobj(
            source,
            settings.s3_private_bucket,
            relative,
            ExtraArgs={"ContentType": content_type},
        )
        return
    target = _root() / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open("wb") as out:
        shutil.copyfileobj(source, out, length=1024 * 1024)


def read(relative: str) -> bytes | None:
    settings = get_settings()
    if settings.media_storage == "s3":
        client = s3_client(settings, private=True)
        try:
            response = client.get_object(Bucket=settings.s3_private_bucket, Key=relative)
        except client.exceptions.NoSuchKey:
            return None
        return response["Body"].read()
    target = local_path(relative)
    return target.read_bytes() if target is not None else None


def delete(relative: str | None) -> None:
    if not relative:
        return
    settings = get_settings()
    if settings.media_storage == "s3":
        client = s3_client(settings, private=True)
        client.delete_object(Bucket=settings.s3_private_bucket, Key=relative)
        return
    target = local_path(relative)
    if target is not None:
        target.unlink(missing_ok=True)
