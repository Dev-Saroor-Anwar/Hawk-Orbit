"""The hourly check's address. Off unless MONITOR_TOKEN is set; see services/monitor.py."""

import hmac
from typing import Annotated

from fastapi import APIRouter, Header, HTTPException, status
from pydantic import BaseModel

from app.config import get_settings
from app.dependencies import SessionDep
from app.services import monitor

router = APIRouter(prefix="/internal", tags=["system"], include_in_schema=False)


class CheckOut(BaseModel):
    payments_checked: int
    payments_fixed: int
    failed_jobs: int


@router.post("/check", response_model=CheckOut)
async def check(
    session: SessionDep, authorization: Annotated[str | None, Header()] = None
) -> CheckOut:
    """Fix payments the site missed, and count jobs that gave up. Only counts come back:
    nothing about who paid or what a job was for."""
    token = get_settings().monitor_token
    sent = (authorization or "").removeprefix("Bearer ")
    if not token or not hmac.compare_digest(sent.encode(), token.encode()):
        # The same answer whether the check is off or the token is wrong.
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not Found")
    result = await monitor.run_check(session)
    return CheckOut(**vars(result))
