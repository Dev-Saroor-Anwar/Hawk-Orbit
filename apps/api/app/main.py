import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import asyncpg
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import DBAPIError
from sqlalchemy.exc import TimeoutError as NoFreeConnection

from app import redis_store
from app.config import get_settings
from app.constants import TOTAL_HEADER, UNREAD_HEADER
from app.database import SessionLocal, engine
from app.middleware import (
    BodyLimitMiddleware,
    ClearCacheMiddleware,
    ErrorCountMiddleware,
    TrafficLimitMiddleware,
    VisitorAddressMiddleware,
)
from app.routes import api_router
from app.services import (  # noqa: F401  (job_handlers registers every kind of job)
    activity,
    cache,
    insights,
    job_handlers,
    retention,
)
from app.services.jobs import Runner
from app.services.storage import StorageError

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
    activity.start(SessionLocal)
    clearing = asyncio.create_task(retention.clear_regularly(SessionLocal))
    yield
    clearing.cancel()
    # By now the server has answered the requests at hand and takes no new ones.
    await asyncio.gather(runner.stop(), insights.counter.stop(SessionLocal))
    await redis_store.close()
    await engine.dispose()


# The pages that describe the API are for development only.
docs = {} if not settings.is_production else {"openapi_url": None}
app = FastAPI(title=settings.app_name, lifespan=lifespan, **docs)

# The last one added runs first. CORS comes before the limit, so the website can read a
# 429 too, and the visitor's address before everything.
app.add_middleware(BodyLimitMiddleware)
app.add_middleware(activity.ActivityLogMiddleware)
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


@app.exception_handler(StorageError)
async def storage_failed(_: Request, error: StorageError) -> JSONResponse:
    """The file store refused or dropped a request: say why, instead of a bare 500."""
    return JSONResponse({"detail": str(error)}, status_code=503)


@app.exception_handler(RequestValidationError)
async def invalid_input(_: Request, error: RequestValidationError) -> JSONResponse:
    """What is wrong with the input, without repeating it: it can be long or a password."""
    problems = [{key: e[key] for key in ("type", "loc", "msg")} for e in error.errors()]
    return JSONResponse({"detail": problems}, status_code=422)


@app.exception_handler(DBAPIError)
async def cannot_be_stored(_: Request, error: DBAPIError) -> JSONResponse:
    """The database refused a value itself: a number out of range, or text with a null
    character. Anything else that goes wrong there is a server error."""
    state = getattr(error.orig, "sqlstate", None) or ""
    refused = isinstance(error.orig.__cause__, asyncpg.DataError) if error.orig else False
    if not refused and not state.startswith("22"):
        raise error
    return JSONResponse(
        {"detail": "Something you entered can't be used. Please check it and try again."},
        status_code=422,
    )


if settings.media_storage == "local":
    # In production, media is served straight from the bucket instead.
    settings.media_dir.mkdir(parents=True, exist_ok=True)
    app.mount(settings.media_url_prefix, StaticFiles(directory=settings.media_dir), name="media")
