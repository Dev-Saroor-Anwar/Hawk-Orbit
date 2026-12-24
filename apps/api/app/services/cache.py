"""Keeps the answers for public pages in Redis, so reading them skips the database.

Every answer is stored with the "edition" it was read under. ``clear`` starts a new
edition, which makes everything stored before it, or being read while it changes, stale at
once. Without Redis, each read goes to the database.
"""

import logging
import secrets
from collections.abc import Awaitable, Callable
from functools import lru_cache
from typing import Any

from fastapi import Response
from pydantic import TypeAdapter

from app import redis_store
from app.constants import PAGE_CACHE_SECONDS

logger = logging.getLogger(__name__)

EDITION_KEY = "cache:edition"
# Set when a change could not be reported to Redis, so its answers can't be trusted yet.
_must_clear = False


@lru_cache
def _adapter(shape: Any) -> TypeAdapter:
    return TypeAdapter(shape)


async def clear() -> None:
    """Forget every stored answer. Called after each change in the admin panel."""
    global _must_clear
    _must_clear = True
    edition = secrets.token_hex(8)
    try:
        await redis_store.run(lambda redis: redis.set(EDITION_KEY, edition))
    except redis_store.RedisUnavailable:
        return
    _must_clear = False


async def read(name: str) -> tuple[bytes | None, bytes | None]:
    """The current edition (None if nothing may be stored) and the stored answer, if any."""
    if _must_clear:
        await clear()
        if _must_clear:
            return None, None
    try:
        edition, stored = await redis_store.run(
            lambda redis: redis.mget(EDITION_KEY, f"cache:{name}")
        )
    except redis_store.RedisUnavailable:
        return None, None
    if edition is None:
        # Redis is new or was emptied.
        await clear()
        return None, None
    if stored is not None:
        stored_edition, _, body = stored.partition(b"\n")
        if stored_edition == edition:
            return edition, body
    return edition, None


async def respond(name: str, shape: Any, load: Callable[[], Awaitable[Any]]) -> Response:
    """Answer with the JSON stored under ``name``, or load it, answer and store it.
    ``shape`` is the route's response model."""
    edition, body = await read(name)
    if body is None:
        body = _adapter(shape).dump_json(await load())
        if edition is not None:
            value = edition + b"\n" + body
            try:
                await redis_store.run(
                    lambda redis: redis.set(f"cache:{name}", value, ex=PAGE_CACHE_SECONDS)
                )
            except redis_store.RedisUnavailable:
                pass
    return Response(body, media_type="application/json")
