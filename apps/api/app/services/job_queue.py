"""The job queue in Redis: which job is due next, and when.

``jobs:due`` is a sorted set of job ids, scored by the time they may run. Taking a job
doesn't remove it but moves it into the future, so if its worker dies it comes up again.
The jobs themselves are in the database (see ``jobs.py``), and the queue can be rebuilt
from there. Every function raises ``RedisUnavailable`` when Redis can't be used."""

import time
from collections.abc import Iterable
from datetime import datetime

from app import redis_store
from app.constants import JOB_LEASE_SECONDS

DUE = "jobs:due"
# Workers in processes of their own wait on this list to hear about new jobs.
NEWS = "jobs:news"
NEWS_MAX = 100

# Answers a job that is due, or when the next one will be.
_TAKE = """
local due = redis.call('ZRANGEBYSCORE', KEYS[1], '-inf', ARGV[1], 'LIMIT', 0, 1)
if due[1] then
  redis.call('ZADD', KEYS[1], ARGV[2], due[1])
  return {due[1], ''}
end
local first = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
return {'', first[2] or ''}
"""


def _text(value: bytes | str) -> str:
    return value.decode() if isinstance(value, bytes) else value


async def take() -> tuple[str | None, float | None]:
    """The id of a job that is due, which is then ours for JOB_LEASE_SECONDS. Without
    one, the seconds until the next is due, or None for an empty queue."""
    now = time.time()
    job_id, next_at = await redis_store.run(
        lambda redis: redis.eval(_TAKE, 1, DUE, now, now + JOB_LEASE_SECONDS)
    )
    if _text(job_id):
        return _text(job_id), None
    return None, max(0.0, float(next_at) - now) if _text(next_at) else None


async def put(job_id: str, when: datetime) -> None:
    await redis_store.run(lambda redis: redis.zadd(DUE, {job_id: when.timestamp()}))


async def remove(job_id: str) -> None:
    await redis_store.run(lambda redis: redis.zrem(DUE, job_id))


async def put_missing(jobs: Iterable[tuple[str, datetime]]) -> None:
    """Add the jobs that aren't in the queue yet."""
    scores = {job_id: when.timestamp() for job_id, when in jobs}
    if scores:
        await redis_store.run(lambda redis: redis.zadd(DUE, scores, nx=True))


async def announce(job_ids: list[str], *, tell_workers: bool) -> None:
    """Queue new jobs to run now."""
    now = time.time()

    async def send(redis) -> None:
        async with redis.pipeline(transaction=False) as pipe:
            pipe.zadd(DUE, dict.fromkeys(job_ids, now))
            if tell_workers:
                pipe.rpush(NEWS, *job_ids)
                pipe.ltrim(NEWS, -NEWS_MAX, -1)
            await pipe.execute()

    await redis_store.run(send)


async def wait_for_news(seconds: int) -> bool:
    """Wait until ``announce`` tells of a new job, or the time is up."""
    return await redis_store.wait_for_item(NEWS, seconds) is not None
