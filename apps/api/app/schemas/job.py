from datetime import datetime
from typing import Literal

from pydantic import BaseModel

JobStatus = Literal["queued", "running", "done", "failed"]


class JobOut(BaseModel):
    """How a background job is doing."""

    id: str
    kind: str
    label: str
    status: JobStatus
    attempts: int
    max_attempts: int
    # Why the last try failed. A queued job with an error is waiting to be tried again.
    error: str | None
    next_try_at: datetime | None
    # Whether /admin/jobs/{id}/file has something to download.
    has_file: bool
    photo_id: int | None
    created_at: datetime
    finished_at: datetime | None
