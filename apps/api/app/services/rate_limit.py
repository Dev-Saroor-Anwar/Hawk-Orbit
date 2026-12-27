"""Counting tries, so nobody can guess passwords, flood inboxes or overload the API.

Counts are kept in Redis, where they survive a restart and are shared by every copy of
the API. Without Redis, or while it is down, they are kept in this process's memory.
Keys are hashed, so Redis never holds anyone's email or IP address.
"""

import hashlib
import hmac
import math
import secrets
import time
from collections import deque
from dataclasses import dataclass

from fastapi import HTTPException, status

from app import redis_store
from app.config import get_settings
from app.constants import FLOOD_WINDOW_SECONDS


@dataclass(frozen=True)
class Limit:
    """At most ``count`` tries for ``key`` in any stretch of ``seconds``."""

    key: str
    count: int
    seconds: int


# Counts a try against every limit, or against none if one is used up. Runs as one step in
# Redis, so tries sent all at once can't slip past. Answers how many ms to wait, or 0.
_CLAIM = """
local time = redis.call('TIME')
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
local wait = 0
for i, key in ipairs(KEYS) do
  local count, window = tonumber(ARGV[2 * i]), tonumber(ARGV[2 * i + 1]) * 1000
  redis.call('ZREMRANGEBYSCORE', key, '-inf', now - window)
  if redis.call('ZCARD', key) >= count then
    local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
    wait = math.max(wait, tonumber(oldest[2]) + window - now)
  end
end
if wait > 0 then return wait end
for i, key in ipairs(KEYS) do
  redis.call('ZADD', key, now, ARGV[1])
  redis.call('EXPIRE', key, ARGV[2 * i + 1])
end
return 0
"""

# Counts a failure, or answers how many ms the block still lasts. The time starts again
# with each failure.
_CLAIM_FAILURE = """
if tonumber(redis.call('GET', KEYS[1]) or '0') >= tonumber(ARGV[1]) then
  return math.max(1, redis.call('PTTL', KEYS[1]))
end
redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], ARGV[2])
return 0
"""

# Adds one to each count and answers the new counts. One round trip for every request.
_COUNT = """
local counts = {}
for i, key in ipairs(KEYS) do
  counts[i] = redis.call('INCR', key)
  if counts[i] == 1 then redis.call('EXPIRE', key, ARGV[1]) end
end
return counts
"""

# The same counts in memory: when each try was made and when to forget them; failures in a
# row and when they are forgotten; and requests per address in the current window.
_tries: dict[str, tuple[deque[float], float]] = {}
_failures: dict[str, tuple[int, float]] = {}
_requests: dict[str, int] = {}
_requests_window = 0


def reset_memory() -> None:
    _tries.clear()
    _failures.clear()
    _requests.clear()


def _name(key: str) -> str:
    secret = get_settings().secret_key.encode()
    return "limit:" + hmac.new(secret, key.encode(), hashlib.sha256).hexdigest()[:32]


async def wait_time(*limits: Limit) -> int:
    """Count one try against every limit and return 0. If one is used up, count nothing
    and return how many seconds to wait."""
    names = [_name(limit.key) for limit in limits]
    args: list[str | int] = [secrets.token_hex(8)]
    for limit in limits:
        args += [limit.count, limit.seconds]
    try:
        wait = await redis_store.run(lambda redis: redis.eval(_CLAIM, len(names), *names, *args))
        return math.ceil(wait / 1000)
    except redis_store.RedisUnavailable:
        return _wait_time_in_memory(names, limits)


def _wait_time_in_memory(names: list[str], limits: tuple[Limit, ...]) -> int:
    now = time.monotonic()
    for name in [n for n, (_, forget_at) in _tries.items() if now >= forget_at]:
        del _tries[name]
    wait = 0.0
    for name, limit in zip(names, limits, strict=True):
        times, _ = _tries.setdefault(name, (deque(), now + limit.seconds))
        while times and now - times[0] >= limit.seconds:
            times.popleft()
        if len(times) >= limit.count:
            wait = max(wait, times[0] + limit.seconds - now)
    if wait > 0:
        return math.ceil(wait)
    for name, limit in zip(names, limits, strict=True):
        times, _ = _tries[name]
        times.append(now)
        _tries[name] = (times, now + limit.seconds)
    return 0


async def check(message: str, *limits: Limit) -> None:
    """Count one try, or answer 429 with this message."""
    wait = await wait_time(*limits)
    if wait:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS, message, headers={"Retry-After": str(wait)}
        )


async def claim_failure(key: str, count: int, seconds: int) -> int:
    """Count a failure in a row and return 0, or return how many seconds the block lasts
    once there were ``count`` of them. ``clear_failures`` starts the count again."""
    name = _name(key)
    try:
        wait = await redis_store.run(
            lambda redis: redis.eval(_CLAIM_FAILURE, 1, name, count, seconds)
        )
        return math.ceil(wait / 1000)
    except redis_store.RedisUnavailable:
        pass
    now = time.monotonic()
    for old in [k for k, (_, ends) in _failures.items() if now >= ends]:
        del _failures[old]
    failed, ends = _failures.get(name, (0, 0.0))
    if failed >= count:
        return math.ceil(ends - now)
    _failures[name] = (failed + 1, now + seconds)
    return 0


async def clear_failures(key: str) -> None:
    name = _name(key)
    _failures.pop(name, None)
    try:
        await redis_store.run(lambda redis: redis.delete(name))
    except redis_store.RedisUnavailable:
        pass


async def flood_wait(visitor: str, *users: str) -> int:
    """Count one request from this address, and from each signed-in user it carries.
    Returns 0, or how many seconds to wait when one of them has made more than
    ``REQUESTS_PER_MINUTE`` or ``USER_REQUESTS_PER_MINUTE``."""
    global _requests_window
    settings = get_settings()
    allowed = {f"requests {visitor}": settings.requests_per_minute}
    allowed |= {f"requests by {user}": settings.user_requests_per_minute for user in users}
    allowed = {key: count for key, count in allowed.items() if count > 0}
    if not allowed:
        return 0
    now = time.time()
    window = int(now // FLOOD_WINDOW_SECONDS)
    names = [f"{_name(key)}:{window}" for key in allowed]
    try:
        made = await redis_store.run(
            lambda redis: redis.eval(_COUNT, len(names), *names, FLOOD_WINDOW_SECONDS * 2)
        )
    except redis_store.RedisUnavailable:
        if window != _requests_window:
            _requests.clear()
            _requests_window = window
        made = []
        for name in names:
            _requests[name] = _requests.get(name, 0) + 1
            made.append(_requests[name])
    if all(count <= limit for count, limit in zip(made, allowed.values(), strict=True)):
        return 0
    return math.ceil((window + 1) * FLOOD_WINDOW_SECONDS - now) or 1
