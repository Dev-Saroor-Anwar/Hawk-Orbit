"""Playing lecture videos uploaded to the site. Links come from the course pages: the
learn page hands enrolled students a link with a token that runs out after a few hours,
and preview lessons have a lasting public link."""

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import FileResponse, RedirectResponse, Response
from sqlalchemy import select

from app.config import get_settings
from app.dependencies import SessionDep
from app.models import Course, Lesson
from app.services import private_files, private_videos

router = APIRouter(tags=["videos"])


def _missing() -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, "Video not found.")


def _play(lesson: Lesson | None, cache_seconds: int) -> Response:
    if lesson is None or not lesson.video_path:
        raise _missing()
    if get_settings().media_storage == "s3":
        url = private_videos.signed_bucket_url(lesson.video_path, lesson.video_type)
        return RedirectResponse(url, status_code=status.HTTP_307_TEMPORARY_REDIRECT)
    path = private_files.local_path(lesson.video_path)
    if path is None:
        raise _missing()
    # FileResponse answers Range requests, so the player can seek without downloading
    # the whole file first.
    return FileResponse(
        path,
        media_type=lesson.video_type or "video/mp4",
        content_disposition_type="inline",
        headers={"Cache-Control": f"private, max-age={cache_seconds}"},
    )


@router.api_route("/videos/{token}", methods=["GET", "HEAD"])
async def play_video(token: str, session: SessionDep) -> Response:
    """Stream an uploaded lecture video, given a link from the learn page."""
    lesson_id = private_videos.read_stream_token(token)
    if lesson_id is None:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "This video link has expired. Reload the page."
        )
    return _play(await session.get(Lesson, lesson_id), cache_seconds=3600)


@router.api_route("/courses/lessons/{lesson_id}/video", methods=["GET", "HEAD"])
async def play_preview(lesson_id: int, session: SessionDep) -> Response:
    """Stream the uploaded video of a free preview lesson. Anyone can watch these."""
    lesson = await session.scalar(
        select(Lesson)
        .join(Course, Course.id == Lesson.course_id)
        .where(
            Lesson.id == lesson_id,
            Lesson.is_preview.is_(True),
            Lesson.is_published.is_(True),
            Course.is_published.is_(True),
        )
    )
    return _play(lesson, cache_seconds=300)
