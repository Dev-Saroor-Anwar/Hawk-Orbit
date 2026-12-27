import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import TimeoutError as NoFreeConnection

from app import redis_store
from app.config import get_settings
from app.constants import TOTAL_HEADER, UNREAD_HEADER
from app.database import SessionLocal, engine
from app.middleware import (
    ClearCacheMiddleware,
    ErrorCountMiddleware,
    TrafficLimitMiddleware,
    VisitorAddressMiddleware,
)
from app.routes import api_router
from app.services import cache, insights, job_handlers  # noqa: F401  (registers every kind of job)
from app.services.jobs import Runner

logger = logging.getLogger(__name__)
settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    # A new version may answer differently, or have other settings.
    await cache.clear()
    runner = Runner(SessionLocal, workers=settings.job_workers)
    if settings.jobs_in_api:
        runner.start()
    insights.counter.start(SessionLocal)
    yield
    # By now the server has answered the requests at hand and takes no new ones.
    await asyncio.gather(runner.stop(), insights.counter.stop(SessionLocal))
    await redis_store.close()
    await engine.dispose()


app = FastAPI(title=settings.app_name, lifespan=lifespan)

# The last one added runs first. CORS comes before the limit, so the website can read a
# 429 too, and the visitor's address before everything.
app.add_middleware(ClearCacheMiddleware)
app.add_middleware(TrafficLimitMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=[TOTAL_HEADER, UNREAD_HEADER, "Retry-After"],
)

app.add_middleware(VisitorAddressMiddleware)
app.add_middleware(ErrorCountMiddleware)

app.include_router(api_router)


@app.exception_handler(NoFreeConnection)
async def too_busy(_: Request, __: Exception) -> JSONResponse:
    """Every database connection stayed in use. Saying so soon is better than letting
    visitors wait for an error."""
    logger.warning("No free database connection, answered 503.")
    return JSONResponse(
        {"detail": "The site is very busy right now. Please try again in a few seconds."},
        status_code=503,
        headers={"Retry-After": "5"},
    )


if settings.media_storage == "local":
    # In production, media is served straight from the bucket instead.
    settings.media_dir.mkdir(parents=True, exist_ok=True)
    app.mount(settings.media_url_prefix, StaticFiles(directory=settings.media_dir), name="media")
