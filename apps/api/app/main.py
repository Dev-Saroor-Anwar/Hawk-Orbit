from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app import redis_store
from app.config import get_settings
from app.constants import TOTAL_HEADER, UNREAD_HEADER
from app.database import SessionLocal
from app.middleware import (
    ClearCacheMiddleware,
    TrafficLimitMiddleware,
    VisitorAddressMiddleware,
)
from app.routes import api_router
from app.services import cache, job_handlers  # noqa: F401  (registers every kind of job)
from app.services.jobs import Runner

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    # A new version may answer differently, or have other settings.
    await cache.clear()
    runner = Runner(SessionLocal, workers=settings.job_workers)
    if settings.jobs_in_api:
        runner.start()
    yield
    await runner.stop()
    await redis_store.close()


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

app.include_router(api_router)

if settings.media_storage == "local":
    # In production, media is served straight from the bucket instead.
    settings.media_dir.mkdir(parents=True, exist_ok=True)
    app.mount(settings.media_url_prefix, StaticFiles(directory=settings.media_dir), name="media")
