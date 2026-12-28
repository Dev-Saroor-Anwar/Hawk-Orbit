"""Lecture videos uploaded in the admin panel.

They are kept apart from public media, see ``private_files.py``. A student whose access is
current gets a link that carries a signed token, valid for a few hours; the API checks it,
and the student's access, and streams the file, or sends the browser on to a short-lived
signed bucket URL.
"""

import asyncio
import uuid
from datetime import timedelta
from urllib.parse import urlsplit

from fastapi import HTTPException, UploadFile, status

from app.config import get_settings
from app.constants import (
    LESSON_VIDEO_FOLDER,
    VIDEO_FILE_LINK_HOURS,
    VIDEO_LINK_HOURS,
    VIDEO_TOKEN_TYPE,
)
from app.services import private_files
from app.services.auth import create_token, read_sign_in
from app.services.storage import s3_client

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
    await asyncio.to_thread(private_files.save, relative, upload.file, VIDEO_TYPES[kind])
    return relative, VIDEO_TYPES[kind], size


# Playing


def stream_path(lesson_id: int, student_id: int | None = None) -> str:
    """A link that plays a lesson's uploaded video for the next few hours, for as long as
    this student may watch. Without a student, it is for the admin panel."""
    token = create_token(
        lesson_id,
        VIDEO_TOKEN_TYPE,
        timedelta(hours=VIDEO_LINK_HOURS),
        session_id=str(student_id) if student_id is not None else None,
    )
    return f"/videos/{token}"


def preview_path(lesson_id: int) -> str:
    """The lasting link for a free preview lesson's uploaded video."""
    return f"/courses/lessons/{lesson_id}/video"


def read_stream_token(token: str) -> tuple[int, int | None] | None:
    """The lesson a link plays, and the student it was made for."""
    link = read_sign_in(token, VIDEO_TOKEN_TYPE)
    if link is None:
        return None
    return link.person_id, int(link.session_id) if link.session_id else None


def signed_bucket_url(
    relative: str, content_type: str | None, seconds: int = VIDEO_FILE_LINK_HOURS * 3600
) -> str:
    """A short-lived signed link to a video in the private bucket. With
    S3_PRIVATE_DELIVERY_URL set, the link points at the website instead, which passes the
    request on to the bucket unchanged, so the signature still holds."""
    settings = get_settings()
    params = {"Bucket": settings.s3_private_bucket, "Key": relative}
    if content_type:
        params["ResponseContentType"] = content_type
    delivery = settings.s3_private_delivery_url.rstrip("/")
    url = s3_client(settings, private=True, path_style=bool(delivery)).generate_presigned_url(
        "get_object", Params=params, ExpiresIn=seconds
    )
    if not delivery:
        return url
    # Path style puts the bucket in the path (https://endpoint/bucket/key?signature), so
    # the website only needs to swap the address in front.
    parts = urlsplit(url)
    return f"{delivery}{parts.path}?{parts.query}"
