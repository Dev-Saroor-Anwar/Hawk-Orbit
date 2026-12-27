"""The optional Redis connection, shared by the traffic limits, the page cache and the job
queue.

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
from redis.exceptions import ConnectionError, RedisError

from app.config import get_settings

logger = logging.getLogger(__name__)

# Long enough that a small server in a rush doesn't take its own slowness for an outage.
TIMEOUT_SECONDS = 2
# After a failure, how long to do without Redis before trying it again.
RETRY_SECONDS = 10

_client: Redis | None = None
# For waiting on a list, which takes longer than any other command may.
_waiting_client: Redis | None = None
_retry_at = 0.0


class RedisUnavailable(Exception):
    """Redis is turned off, or isn't answering."""


def _new_client(timeout: float = TIMEOUT_SECONDS) -> Redis:
    pool = BlockingConnectionPool.from_url(
        get_settings().redis_url,
        # In a rush, requests take turns with these instead of failing.
        max_connections=20,
        timeout=timeout,
        socket_connect_timeout=TIMEOUT_SECONDS,
        socket_timeout=timeout,
        # One quick second try, because hosts close connections that sit idle. Not after a
        # timeout, which would double the wait.
        retry=Retry(NoBackoff(), 1, supported_errors=(ConnectionError,)),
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


async def wait_for_item(key: str, seconds: int) -> bytes | None:
    """Take the first item off a list, waiting up to ``seconds`` for one."""
    global _waiting_client
    if not get_settings().redis_url:
        raise RedisUnavailable
    if _waiting_client is None:
        _waiting_client = _new_client(seconds + 5)
    try:
        item = await _waiting_client.blpop([key], timeout=seconds)
    except (RedisError, OSError) as error:
        raise RedisUnavailable from error
    return item[1] if item else None


async def status() -> Literal["off", "ok", "down"]:
    if not get_settings().redis_url:
        return "off"
    try:
        await run(lambda redis: redis.ping())
    except RedisUnavailable:
        return "down"
    return "ok"


async def close() -> None:
    global _client, _waiting_client, _retry_at
    clients = [client for client in (_client, _waiting_client) if client is not None]
    _client, _waiting_client, _retry_at = None, None, 0.0
    for client in clients:
        await client.aclose()
