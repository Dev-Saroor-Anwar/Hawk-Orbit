"""Keeps answers that are read often in Redis, so reading them skips the database.

Every answer is stored with the "edition" it was read under. ``clear`` starts a new
edition, which makes everything stored before it, or being read while it changes, stale at
once. A student's own answers also carry that student's edition, which ``forget_student``
renews. Without Redis, each read goes to the database.
"""

import logging
import secrets
from collections.abc import Awaitable, Callable
from functools import lru_cache
from typing import Any

from fastapi import Response
from pydantic import TypeAdapter

from app import redis_store
from app.constants import STUDENT_EDITION_SECONDS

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


async def forget_student(student_id: int) -> None:
    """Forget what is stored for one student. Called after their courses, progress or
    access change, so they see it at once. Nobody else's answers are touched."""
    global _must_clear
    edition = secrets.token_hex(8)
    key = _student_edition_key(student_id)
    try:
        await redis_store.run(lambda redis: redis.set(key, edition, ex=STUDENT_EDITION_SECONDS))
    except redis_store.RedisUnavailable:
        # Which students changed isn't remembered, so everything is dropped later.
        _must_clear = True


def _student_edition_key(student_id: int) -> str:
    return f"cache:student:{student_id}:edition"


def _key(name: str, student_id: int | None) -> str:
    """Private answers carry the student's id, so one can never be handed to another."""
    return f"cache:{name}" if student_id is None else f"cache:student:{student_id}:{name}"


async def read(name: str, student_id: int | None = None) -> tuple[bytes | None, bytes | None]:
    """The current edition (None if nothing may be stored) and the stored answer, if any."""
    if _must_clear:
        await clear()
        if _must_clear:
            return None, None
    keys = [EDITION_KEY, _key(name, student_id)]
    if student_id is not None:
        keys.append(_student_edition_key(student_id))
    try:
        edition, stored, *own = await redis_store.run(lambda redis: redis.mget(keys))
    except redis_store.RedisUnavailable:
        return None, None
    if edition is None:
        # Redis is new or was emptied.
        await clear()
        return None, None
    if student_id is not None:
        if own[0] is None:
            await forget_student(student_id)
            return None, None
        # Stale as soon as either an admin or the student changes something.
        edition += b"." + own[0]
    if stored is not None:
        stored_edition, _, body = stored.partition(b"\n")
        if stored_edition == edition:
            return edition, body
    return edition, None


async def respond(
    name: str,
    shape: Any,
    load: Callable[[], Awaitable[Any]],
    *,
    seconds: int,
    student_id: int | None = None,
) -> Response:
    """Answer with the JSON stored under ``name``, or load it, answer and store it for
    ``seconds``. ``shape`` is the route's response model. Give ``student_id`` for anything
    that belongs to one student."""
    edition, body = await read(name, student_id)
    if body is None:
        body = _adapter(shape).dump_json(await load())
        if edition is not None:
            value = edition + b"\n" + body
            try:
                await redis_store.run(
                    lambda redis: redis.set(_key(name, student_id), value, ex=seconds)
                )
            except redis_store.RedisUnavailable:
                pass
    return Response(body, media_type="application/json")
