import asyncio
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Response, status

from app.constants import JOB_IDS_MAX, MANAGER
from app.dependencies import CurrentAdmin, SessionDep, role_allows
from app.models import AdminUser, Job
from app.schemas.job import JobOut, JobStatus
from app.services import jobs, private_files

router = APIRouter(prefix="/admin/jobs", tags=["admin: background jobs"])


def job_out(job: Job) -> JobOut:
    kind = jobs.KINDS.get(job.kind)
    result = job.result or {}
    return JobOut(
        id=job.id,
        kind=job.kind,
        label=kind.label if kind else job.kind,
        status=job.status,  # type: ignore[arg-type]
        attempts=job.attempts,
        max_attempts=job.max_attempts,
        error=job.error,
        next_try_at=job.run_at if job.status == "queued" and job.attempts else None,
        has_file="file" in result,
        photo_id=result.get("photo_id"),
        created_at=job.created_at,
        finished_at=job.finished_at,
    )


# What editors may see. The other jobs are about students, applicants and payments.
EDITOR_KINDS = ("photo", "delete-files")


async def _job_for(session: SessionDep, admin: AdminUser, job_id: str) -> Job:
    job = await jobs.get_job(session, job_id)
    if job.kind not in EDITOR_KINDS and not role_allows(admin, MANAGER):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Your role doesn't allow this.")
    return job


@router.get("", response_model=list[JobOut])
async def list_jobs(
    session: SessionDep,
    admin: CurrentAdmin,
    status_filter: Annotated[JobStatus | None, Query(alias="status")] = None,
    ids: Annotated[list[str] | None, Query(max_length=JOB_IDS_MAX)] = None,
) -> list[JobOut]:
    """The latest background jobs, newest first. ``status=failed`` lists those that used
    up every try. Repeat ``ids`` to follow several jobs at once."""
    kinds = None if role_allows(admin, MANAGER) else EDITOR_KINDS
    found = await jobs.list_jobs(session, ids=ids, status=status_filter, kinds=kinds)
    return [job_out(job) for job in found]


@router.get("/{job_id}", response_model=JobOut)
async def get_job(job_id: str, session: SessionDep, admin: CurrentAdmin) -> JobOut:
    return job_out(await _job_for(session, admin, job_id))


@router.get("/{job_id}/file")
async def download_file(job_id: str, session: SessionDep, admin: CurrentAdmin) -> Response:
    """The file a finished job made, such as an export. Kept for a day."""
    result = (await _job_for(session, admin, job_id)).result or {}
    path = result.get("file")
    data = await asyncio.to_thread(private_files.read, path) if path else None
    if data is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "This job has no file to download.")
    return Response(
        data,
        media_type=result["type"],
        headers={
            "Content-Disposition": f'attachment; filename="{result["filename"]}"',
            "Cache-Control": "private, no-store",
        },
    )


@router.post("/{job_id}/retry", response_model=JobOut)
async def retry_job(job_id: str, session: SessionDep, admin: CurrentAdmin) -> JobOut:
    """Give a failed job a fresh set of tries."""
    await _job_for(session, admin, job_id)
    return job_out(await jobs.try_again(session, job_id))


@router.delete("/{job_id}", status_code=status.HTTP_204_NO_CONTENT)
async def dismiss_job(job_id: str, session: SessionDep, admin: CurrentAdmin) -> None:
    """Remove a finished or failed job from the list, with its file."""
    await _job_for(session, admin, job_id)
    await jobs.dismiss(session, job_id)
