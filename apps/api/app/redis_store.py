"""The optional Redis connection, shared by the traffic limits and the page cache.

The site must keep working without Redis. Callers use ``run`` and handle
``RedisUnavailable``, which is raised at once while Redis is off or was just found to be
down, so an outage never makes every visitor wait for a timeout.
"""

import logging
import time
from collections.abc import Awaitable, Callable
from typing import Literal

from redis.asyncio import BlockingConnectionPool, Redis
from redis.asyncio.retry import Retry
from redis.backoff import NoBackoff
from redis.exceptions import RedisError

from app.config import get_settings

logger = logging.getLogger(__name__)

TIMEOUT_SECONDS = 0.5
# After a failure, how long to do without Redis before trying it again.
RETRY_SECONDS = 10

_client: Redis | None = None
_retry_at = 0.0


class RedisUnavailable(Exception):
    """Redis is turned off, or isn't answering."""


def _new_client() -> Redis:
    pool = BlockingConnectionPool.from_url(
        get_settings().redis_url,
        # In a rush, requests take turns with these instead of failing.
        max_connections=20,
        timeout=TIMEOUT_SECONDS,
        socket_connect_timeout=TIMEOUT_SECONDS,
        socket_timeout=TIMEOUT_SECONDS,
        # One quick second try, because hosts close connections that sit idle.
        retry=Retry(NoBackoff(), 1),
    )
    return Redis.from_pool(pool)


async def run[T](operation: Callable[[Redis], Awaitable[T]]) -> T:
    """Do something with Redis, or raise ``RedisUnavailable``."""
    global _client, _retry_at
    if not get_settings().redis_url or time.monotonic() < _retry_at:
        raise RedisUnavailable
    if _client is None:
        _client = _new_client()
    try:
        return await operation(_client)
    except (RedisError, OSError) as error:
        _retry_at = time.monotonic() + RETRY_SECONDS
        # Only the kind of error, because the message can hold the server's address.
        logger.warning("Redis is not answering (%s). Working without it.", type(error).__name__)
        raise RedisUnavailable from error


async def status() -> Literal["off", "ok", "down"]:
    if not get_settings().redis_url:
        return "off"
    try:
        await run(lambda redis: redis.ping())
    except RedisUnavailable:
        return "down"
    return "ok"


async def close() -> None:
    global _client, _retry_at
    client, _client, _retry_at = _client, None, 0.0
    if client is not None:
        await client.aclose()
