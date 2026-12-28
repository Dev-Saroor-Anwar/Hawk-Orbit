"""Work that shouldn't hold up a web request: emails, photo processing, exports and
deleting files.

- Redis is the queue: it hands out the jobs, times the retries and notices when a worker
  died (``job_queue.py``). Any number of workers can share it, in the API or in processes
  of their own (``python -m app.worker``).
- The database keeps the record of each job. ``add`` writes it in the caller's own
  transaction, so a job exists only if the change that needs it was saved too, and losing
  Redis loses no job. While Redis is off or down, workers take jobs from the database,
  where PostgreSQL's SKIP LOCKED gives each job to one of them.
- A failed try is repeated later, with longer and longer waits. When every try is used up
  the job stays in the list as "failed" (the dead-letter queue) until an admin tries it
  again or dismisses it.
- What a handler changes in the database is saved together with "done", so those changes
  happen once even if a worker dies halfway. An email can't be taken back like that, so in
  that rare case it may arrive twice; Brevo drops the second one when it gets our key.
"""

import asyncio
import logging
import random
import time
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any

from fastapi import HTTPException
from sqlalchemy import and_, delete, event, func, or_, select, update
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Session

from app.config import get_settings
from app.constants import (
    JOB_FAILED_KEEP_DAYS,
    JOB_KEEP_DAYS,
    JOB_LISTEN_SECONDS,
    JOB_LOCK_MARGIN_SECONDS,
    JOB_POLL_SECONDS,
    JOB_RETRY_BASE_SECONDS,
    JOB_RETRY_FACTOR,
    JOB_RETRY_MAX_SECONDS,
    JOB_STOP_SECONDS,
    JOB_TIDY_SECONDS,
)
from app.database import utcnow
from app.models import Job
from app.redis_store import RedisUnavailable
from app.services import cache, job_queue, private_files
from app.services.access import aware
from app.services.media import delete_media

logger = logging.getLogger(__name__)

Sessions = Callable[[], Any]


class JobError(Exception):
    """This try didn't work; the message is shown to admins. The job is tried again."""


@dataclass
class Run:
    """One try at a job, as its handler sees it."""

    id: str
    kind: str
    payload: dict[str, Any]
    attempt: int
    max_attempts: int
    # Media files the handler has written. They are deleted if the try fails.
    new_media: list[str] = field(default_factory=list)

    @property
    def uuid(self) -> str:
        """The same for every try, so a mail service can spot a repeat."""
        return str(uuid.UUID(self.id))


Handler = Callable[[AsyncSession, Run], Awaitable[dict[str, Any] | None]]


@dataclass(frozen=True)
class Kind:
    label: str
    handler: Handler
    timeout: float
    attempts: int
    clears_cache: bool


KINDS: dict[str, Kind] = {}


def handles(
    kind: str, label: str, *, timeout: float = 60, attempts: int = 6, clears_cache: bool = False
) -> Callable[[Handler], Handler]:
    """Register the function that does one kind of job. ``timeout`` is in seconds for each
    try. ``clears_cache`` is for jobs that change what the public pages show."""

    def register(handler: Handler) -> Handler:
        KINDS[kind] = Kind(label, handler, timeout, attempts, clears_cache)
        return handler

    return register


# Adding jobs


async def add(
    session: AsyncSession,
    kind: str,
    payload: dict[str, Any],
    *,
    key: str | None = None,
    admin_id: int | None = None,
) -> tuple[str, bool]:
    """Add a job to the session's transaction; it starts once that is committed. Returns
    its id and whether it is new: with a ``key`` used before, nothing is added and the
    earlier job's id is returned."""
    job_id = uuid.uuid4().hex
    dialect = postgresql if session.get_bind().dialect.name == "postgresql" else sqlite
    result = await session.execute(
        dialect.insert(Job)
        .values(
            id=job_id,
            kind=kind,
            payload=payload,
            key=key,
            max_attempts=KINDS[kind].attempts,
            admin_id=admin_id,
        )
        .on_conflict_do_nothing(index_elements=["key"])
    )
    if result.rowcount != 1:
        earlier = await session.scalar(select(Job.id).where(Job.key == key))
        return earlier or "", False
    session.info.setdefault("jobs_added", []).append(job_id)
    return job_id, True


# Keeps the tasks below alive until they are done.
_announcing: set[asyncio.Task] = set()


@event.listens_for(Session, "after_commit")
def _committed(session: Session) -> None:
    job_ids = session.info.pop("jobs_added", None)
    if job_ids:
        task = asyncio.get_running_loop().create_task(_announce(job_ids))
        _announcing.add(task)
        task.add_done_callback(_announcing.discard)


@event.listens_for(Session, "after_rollback")
def _rolled_back(session: Session) -> None:
    session.info.pop("jobs_added", None)


async def _announce(job_ids: list[str]) -> None:
    try:
        await job_queue.announce(job_ids, tell_workers=not get_settings().jobs_in_api)
    except RedisUnavailable:
        pass  # Workers look in the database instead.
    for runner in _runners:
        runner.wake()


async def announced() -> None:
    """Wait until every job added so far has been announced."""
    await asyncio.gather(*_announcing)


# Running jobs


def retry_delay(attempt: int) -> float:
    """Seconds to wait after a failed try: about 15, 45, 135…, up to an hour. A bit of
    chance keeps jobs that failed together from all coming back at once."""
    delay = min(JOB_RETRY_BASE_SECONDS * JOB_RETRY_FACTOR ** (attempt - 1), JOB_RETRY_MAX_SECONDS)
    return delay * random.uniform(0.8, 1.2)


def _waiting():
    now = utcnow()
    return and_(
        # Jobs from a newer version of the app are left for its own workers.
        Job.kind.in_(KINDS),
        Job.status.in_(("queued", "running")),
        or_(
            and_(Job.status == "queued", Job.run_at <= now),
            and_(Job.status == "running", Job.locked_until <= now),
        ),
    )


async def _claim(session: AsyncSession, job_id: str | None = None) -> Run | bool:
    """Take this job, or the next one that is due. False if there is none, True if one was
    dealt with without having to run it."""
    query = select(Job).where(_waiting()).order_by(Job.run_at).limit(1)
    if job_id is not None:
        query = query.where(Job.id == job_id)
    job = await session.scalar(query.with_for_update(skip_locked=True))
    if job is None:
        return False
    if job.attempts >= job.max_attempts:
        # Its worker died every time, perhaps because of this very job.
        job.status, job.finished_at, job.locked_until = "failed", utcnow(), None
        job.error = "The server stopped while working on this."
        await session.commit()
        await _schedule(job.id, None)
        logger.error("Job %s (%s) failed for good: its worker kept dying.", job.id, job.kind)
        return True
    job.status = "running"
    job.attempts += 1
    lease = KINDS[job.kind].timeout + JOB_LOCK_MARGIN_SECONDS
    job.locked_until = utcnow() + timedelta(seconds=lease)
    run = Run(job.id, job.kind, job.payload, job.attempts, job.max_attempts)
    await session.commit()
    return run


async def _schedule(job_id: str, when: datetime | None) -> None:
    """Say in the queue when a job may run next, or with None that it is finished."""
    try:
        if when is None:
            await job_queue.remove(job_id)
        else:
            await job_queue.put(job_id, when)
    except RedisUnavailable:
        pass  # The job comes up again when its lease ends, and is put right then.


async def _put_right(session: AsyncSession, job_id: str) -> None:
    """The queue said this job was due, but the database doesn't agree."""
    job = await session.get(Job, job_id)
    if job is None or job.status not in ("queued", "running"):
        when = None
    elif job.kind not in KINDS:
        when = utcnow() + timedelta(seconds=60)  # for a newer version's worker
    else:
        when = aware(job.run_at if job.status == "queued" else job.locked_until)
    await _schedule(job_id, when)


def _mine(run: Run):
    """The job, as long as no other worker has taken over."""
    return update(Job).where(Job.id == run.id, Job.status == "running", Job.attempts == run.attempt)


async def _finish(session: AsyncSession, run: Run, result: dict[str, Any] | None) -> bool:
    saved = await session.execute(
        _mine(run)
        .values(
            status="done",
            payload={},
            result=result,
            error=None,
            locked_until=None,
            finished_at=utcnow(),
        )
        .execution_options(synchronize_session=False)
    )
    if saved.rowcount != 1:
        await session.rollback()
        return False
    await session.commit()
    return True


async def _fail(sessions: Sessions, run: Run, error: str, *, for_good: bool) -> None:
    values: dict[str, Any] = {"error": error, "locked_until": None}
    if for_good or run.attempt >= run.max_attempts:
        values |= {"status": "failed", "finished_at": utcnow()}
        logger.error("Job %s (%s) failed for good: %s", run.id, run.kind, error)
        next_try = None
    else:
        delay = retry_delay(run.attempt)
        next_try = utcnow() + timedelta(seconds=delay)
        values |= {"status": "queued", "run_at": next_try}
        logger.warning(
            "Job %s (%s) failed on try %s of %s, trying again in %.0f s: %s",
            run.id,
            run.kind,
            run.attempt,
            run.max_attempts,
            delay,
            error,
        )
    async with sessions() as session:
        saved = await session.execute(_mine(run).values(**values))
        await session.commit()
    if saved.rowcount == 1:
        await _schedule(run.id, next_try)


async def _give_back(sessions: Sessions, run: Run) -> None:
    """The server is stopping. Another worker, or this one after the restart, starts the
    job afresh, and this try doesn't count."""
    async with sessions() as session:
        await session.execute(
            _mine(run).values(
                status="queued", attempts=run.attempt - 1, run_at=utcnow(), locked_until=None
            )
        )
        await session.commit()
    await _schedule(run.id, utcnow())


async def _drop_new_media(run: Run) -> None:
    for path in run.new_media:
        try:
            await asyncio.to_thread(delete_media, path)
        except Exception:
            logger.exception("Could not delete %s, left over from job %s.", path, run.id)


async def _work(sessions: Sessions, run: Run) -> None:
    kind = KINDS[run.kind]
    error, for_good = "", False
    try:
        async with sessions() as session, asyncio.timeout(kind.timeout):
            result = await kind.handler(session, run)
            finished = await _finish(session, run, result)
    except asyncio.CancelledError:
        await asyncio.shield(_give_back(sessions, run))
        await _drop_new_media(run)
        raise
    except TimeoutError:
        error = f"It took longer than {kind.timeout:.0f} seconds."
    except JobError as problem:
        error = str(problem)
    except HTTPException as problem:
        # The services say what is wrong this way. Below 500, trying again can't help.
        error, for_good = str(problem.detail), problem.status_code < 500
    except Exception as problem:
        logger.exception("Job %s (%s) hit an unexpected error.", run.id, run.kind)
        error = f"Unexpected error ({type(problem).__name__}). The server log has the details."
    else:
        if not finished:
            await _drop_new_media(run)
            return
        await _schedule(run.id, None)
        if kind.clears_cache:
            await cache.clear()
        return
    await _drop_new_media(run)
    await _fail(sessions, run, error, for_good=for_good)


async def _seconds_until_next(sessions: Sessions) -> float | None:
    """How long until a job is due, or None when none is waiting."""
    async with sessions() as session:
        rows = await session.execute(
            select(Job.status, func.min(Job.run_at), func.min(Job.locked_until))
            .where(Job.kind.in_(KINDS), Job.status.in_(("queued", "running")))
            .group_by(Job.status)
        )
        times = [run_at if state == "queued" else until for state, run_at, until in rows]
    if not times:
        return None
    return max(0.0, (min(aware(t) for t in times) - utcnow()).total_seconds())


async def _fill_queue(sessions: Sessions) -> None:
    """Put every waiting job in Redis, in case it was added while Redis was away."""
    async with sessions() as session:
        rows = await session.execute(
            select(Job.id, Job.status, Job.run_at, Job.locked_until).where(
                Job.status.in_(("queued", "running"))
            )
        )
        waiting = [
            (job_id, aware(run_at if state == "queued" else until))
            for job_id, state, run_at, until in rows
        ]
    await job_queue.put_missing(waiting)


async def tidy(sessions: Sessions) -> None:
    """Delete finished jobs after a while, with the files they kept."""
    now = utcnow()
    async with sessions() as session:
        old = or_(
            and_(Job.status == "done", Job.finished_at < now - timedelta(days=JOB_KEEP_DAYS)),
            and_(
                Job.status == "failed",
                Job.finished_at < now - timedelta(days=JOB_FAILED_KEEP_DAYS),
            ),
        )
        for job in list(await session.scalars(select(Job).where(old).limit(500))):
            await _remove(session, job)
        await session.commit()


async def _remove(session: AsyncSession, job: Job) -> None:
    for path in ((job.payload or {}).get("file"), (job.result or {}).get("file")):
        await asyncio.to_thread(private_files.delete, path)
    await session.execute(delete(Job).where(Job.id == job.id))


_runners: set["Runner"] = set()


class Runner:
    """Runs jobs in the background of this process.

    Inside the API it sleeps until a job is added here or a retry is due, and asks neither
    Redis nor the database in between, so a database that charges for awake time can sleep
    too. A process of its own hears about jobs added elsewhere through Redis, with
    ``listen``. While Redis is down it looks in the database every few seconds."""

    def __init__(self, sessions: Sessions, *, workers: int, listen: bool = False) -> None:
        self.sessions = sessions
        self.workers = workers
        self.listen = listen
        self.stopping = False
        # Whether Redis knows every waiting job.
        self.queue_filled = False
        self._events: list[asyncio.Event] = []
        self._loops: list[asyncio.Task] = []
        self._listener: asyncio.Task | None = None
        self._tidied = float("-inf")

    def start(self) -> None:
        _runners.add(self)
        for _ in range(self.workers):
            wake = asyncio.Event()
            self._events.append(wake)
            self._loops.append(asyncio.create_task(self._loop(wake)))
        if self.listen:
            self._listener = asyncio.create_task(self._listen())

    def wake(self) -> None:
        for wake in self._events:
            wake.set()

    async def stop(self) -> None:
        """Let the jobs at hand finish, and give back those that take too long."""
        self.stopping = True
        if self._listener is not None:
            self._listener.cancel()
            await asyncio.gather(self._listener, return_exceptions=True)
        self.wake()
        if self._loops:
            _, late = await asyncio.wait(self._loops, timeout=JOB_STOP_SECONDS)
            for task in late:
                task.cancel()
            await asyncio.gather(*late, return_exceptions=True)
        _runners.discard(self)

    async def run_next(self) -> tuple[bool, float | None]:
        """Run the next job that is due. Returns whether there was one, and otherwise the
        seconds until the next is due, or None if nothing is waiting."""
        try:
            if not self.queue_filled:
                await _fill_queue(self.sessions)
                self.queue_filled = True
            job_id, delay = await job_queue.take()
        except RedisUnavailable:
            self.queue_filled = False
            job_id = None
        else:
            if job_id is None:
                return False, delay
        async with self.sessions() as session:
            run = await _claim(session, job_id)
            if run is False and job_id is not None:
                await _put_right(session, job_id)
                return True, None
        if isinstance(run, Run):
            await _work(self.sessions, run)
        if run:
            return True, None
        return False, await _seconds_until_next(self.sessions)

    async def _loop(self, wake: asyncio.Event) -> None:
        trouble = 0
        while not self.stopping:
            wake.clear()
            try:
                if time.monotonic() - self._tidied > JOB_TIDY_SECONDS:
                    self._tidied = time.monotonic()
                    self.queue_filled = False
                    await tidy(self.sessions)
                busy, delay = await self.run_next()
                trouble = 0
                if busy:
                    continue
            except Exception:
                trouble += 1
                logger.exception("Could not look for jobs.")
                delay = min(5.0 * 2 ** (trouble - 1), 300)
            if self.listen:
                delay = min(delay if delay is not None else JOB_TIDY_SECONDS, JOB_TIDY_SECONDS)
            try:
                await asyncio.wait_for(wake.wait(), delay)
            except TimeoutError:
                pass

    async def _listen(self) -> None:
        while True:
            try:
                if await job_queue.wait_for_news(JOB_LISTEN_SECONDS):
                    self.wake()
            except RedisUnavailable:
                await asyncio.sleep(JOB_POLL_SECONDS)
                self.wake()


# For admins


def _not_found() -> HTTPException:
    return HTTPException(404, "This job no longer exists. Finished jobs are deleted after a day.")


async def list_jobs(
    session: AsyncSession,
    *,
    ids: list[str] | None = None,
    status: str | None = None,
    kinds: tuple[str, ...] | None = None,
) -> list[Job]:
    query = select(Job).order_by(Job.created_at.desc()).limit(200)
    if ids is not None:
        query = query.where(Job.id.in_(ids))
    if status is not None:
        query = query.where(Job.status == status)
    if kinds is not None:
        query = query.where(Job.kind.in_(kinds))
    return list(await session.scalars(query))


async def get_job(session: AsyncSession, job_id: str) -> Job:
    job = await session.get(Job, job_id)
    if job is None:
        raise _not_found()
    return job


async def try_again(session: AsyncSession, job_id: str) -> Job:
    """Give a failed job a fresh set of tries."""
    result = await session.execute(
        update(Job)
        .where(Job.id == job_id, Job.status == "failed")
        .values(status="queued", attempts=0, run_at=utcnow(), finished_at=None)
        .execution_options(synchronize_session=False)
    )
    job = await get_job(session, job_id)
    if result.rowcount != 1:
        raise HTTPException(409, "Only failed jobs can be tried again.")
    session.info.setdefault("jobs_added", []).append(job_id)
    await session.commit()
    await session.refresh(job)
    return job


async def dismiss(session: AsyncSession, job_id: str) -> None:
    job = await get_job(session, job_id)
    if job.status not in ("done", "failed"):
        raise HTTPException(409, "This job hasn't finished yet.")
    await _remove(session, job)
    await session.commit()
