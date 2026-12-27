import asyncio
import time

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import text

from app import redis_store
from app.constants import READY_CHECK_SECONDS, READY_TIMEOUT_SECONDS
from app.database import engine
from app.services import error_rate

router = APIRouter(tags=["system"])

_ready_until = 0.0


@router.get("/health")
async def health() -> dict[str, str]:
    """Is this copy of the API running? Always "ok" when it is, because it works without
    Redis too. It doesn't touch the database, so checking it often lets a free database
    sleep, and a database outage never makes the host restart the API for nothing."""
    return {"status": "ok", "redis": await redis_store.status()}


@router.get("/health/ready")
async def ready() -> dict[str, str]:
    """Can this copy serve visitors? 503 while it can't reach the database. For load
    balancers and for checking a new version before it gets traffic."""
    global _ready_until
    if time.monotonic() >= _ready_until:
        try:
            async with asyncio.timeout(READY_TIMEOUT_SECONDS), engine.connect() as connection:
                await connection.execute(text("SELECT 1"))
        except Exception:  # whatever it is, this copy can't serve visitors
            raise HTTPException(
                status.HTTP_503_SERVICE_UNAVAILABLE, "The database is not answering."
            ) from None
        # Remembered for a moment, so nobody can keep the database busy with this.
        _ready_until = time.monotonic() + READY_CHECK_SECONDS
    return {"status": "ready", "redis": await redis_store.status()}


@router.get("/health/errors")
async def errors() -> dict[str, float | bool]:
    """The share of this copy's answers in the last minutes that were server errors, and
    whether there were enough answers to go by."""
    return error_rate.report()
