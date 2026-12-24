"""Lecture videos uploaded in the admin panel.

They are kept apart from public media: locally in PRIVATE_MEDIA_DIR, which the API
never serves as static files, and in production in S3_PRIVATE_BUCKET, a bucket with
public access off. A student whose access is current gets a link that carries a
signed token, valid for a few hours; the API checks it and streams the file, or sends
the browser on to a short-lived signed bucket URL.
"""

import shutil
import uuid
from datetime import timedelta
from pathlib import Path
from typing import BinaryIO

from fastapi import HTTPException, UploadFile, status

from app.config import get_settings
from app.constants import LESSON_VIDEO_FOLDER, VIDEO_LINK_HOURS, VIDEO_TOKEN_TYPE
from app.services.auth import create_token, read_token

# What the first bytes of each accepted kind of file look like.
WEBM_MAGIC = b"\x1a\x45\xdf\xa3"
VIDEO_TYPES = {"mp4": "video/mp4", "mov": "video/quicktime", "webm": "video/webm"}


def _invalid(message: str) -> HTTPException:
    return HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, message)


def sniff_video(head: bytes) -> str | None:
    """The file's extension, judged by its content rather than its name."""
    if head.startswith(WEBM_MAGIC):
        return "webm"
    if head[4:8] == b"ftyp":
        return "mov" if head[8:10] == b"qt" else "mp4"
    return None


def _local_root() -> Path:
    return get_settings().private_media_dir.resolve()


def local_path(relative: str) -> Path | None:
    root = _local_root()
    target = (root / relative).resolve()
    return target if target.is_relative_to(root) and target.is_file() else None


def _s3():
    from app.services.storage import _s3_client

    return _s3_client(get_settings())


def _write(relative: str, source: BinaryIO, content_type: str) -> None:
    settings = get_settings()
    if settings.media_storage == "s3":
        _s3().upload_fileobj(
            source,
            settings.s3_private_bucket,
            relative,
            ExtraArgs={"ContentType": content_type},
        )
        return
    target = _local_root() / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open("wb") as out:
        shutil.copyfileobj(source, out, length=1024 * 1024)


def delete_video(relative: str | None) -> None:
    if not relative:
        return
    settings = get_settings()
    if settings.media_storage == "s3":
        _s3().delete_object(Bucket=settings.s3_private_bucket, Key=relative)
        return
    target = local_path(relative)
    if target is not None:
        target.unlink()


async def save_video(upload: UploadFile) -> tuple[str, str, int]:
    """Store an uploaded lecture video. Returns its path, type and size in bytes."""
    settings = get_settings()
    if not settings.video_uploads_enabled:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Video uploads aren't set up on this server yet. Paste a video link instead.",
        )
    limit = settings.max_video_upload_mb * 1024 * 1024
    size = upload.size
    if size is None:
        upload.file.seek(0, 2)
        size = upload.file.tell()
    if size == 0:
        raise _invalid("That video file is empty.")
    if size > limit:
        raise _invalid(f"Videos can be up to {settings.max_video_upload_mb} MB.")
    upload.file.seek(0)
    kind = sniff_video(upload.file.read(16))
    if kind is None:
        raise _invalid("Upload an MP4, MOV or WebM video file.")
    upload.file.seek(0)
    relative = f"{LESSON_VIDEO_FOLDER}/{uuid.uuid4().hex}.{kind}"
    _write(relative, upload.file, VIDEO_TYPES[kind])
    return relative, VIDEO_TYPES[kind], size


# Playing


def stream_path(lesson_id: int) -> str:
    """A link that plays a lesson's uploaded video for the next few hours."""
    token = create_token(lesson_id, VIDEO_TOKEN_TYPE, timedelta(hours=VIDEO_LINK_HOURS))
    return f"/videos/{token}"


def preview_path(lesson_id: int) -> str:
    """The lasting link for a free preview lesson's uploaded video."""
    return f"/courses/lessons/{lesson_id}/video"


def read_stream_token(token: str) -> int | None:
    return read_token(token, VIDEO_TOKEN_TYPE)


def signed_bucket_url(relative: str, content_type: str | None) -> str:
    settings = get_settings()
    params = {"Bucket": settings.s3_private_bucket, "Key": relative}
    if content_type:
        params["ResponseContentType"] = content_type
    return _s3().generate_presigned_url(
        "get_object", Params=params, ExpiresIn=VIDEO_LINK_HOURS * 3600
    )
