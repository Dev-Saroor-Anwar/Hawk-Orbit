"""Several workers at once on a real PostgreSQL. Needs an empty database:

TEST_DATABASE_URL=postgresql://… uv run pytest tests/test_jobs_postgres.py
"""

import asyncio
import os
from collections import Counter

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.config import Settings
from app.models import AdminUser, Job
from app.services import jobs

URL = os.environ.get("TEST_DATABASE_URL")

pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL is not set")


def test_each_job_goes_to_one_worker(monkeypatch: pytest.MonkeyPatch) -> None:
    ran: Counter = Counter()
    monkeypatch.setattr(jobs, "KINDS", {})

    @jobs.handles("count", "Counts")
    async def count(session, run) -> None:
        ran[run.payload["n"]] += 1
        await asyncio.sleep(0.005)

    async def scenario() -> dict:
        engine = create_async_engine(Settings(database_url=URL).database_url, pool_size=10)
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        async with engine.begin() as conn:
            for table in (Job.__table__, AdminUser.__table__):
                await conn.run_sync(table.drop, checkfirst=True)
            for table in (AdminUser.__table__, Job.__table__):
                await conn.run_sync(table.create)
        async with sessions() as session:
            for n in range(100):
                await jobs.add(session, "count", {"n": n})
                # The same key again adds nothing, on PostgreSQL too.
                await jobs.add(session, "count", {"n": 0}, key="first")
            await session.commit()
        runners = [jobs.Runner(sessions, workers=4) for _ in range(2)]
        for runner in runners:
            runner.start()
        for _ in range(200):
            async with sessions() as session:
                rows = await session.execute(select(Job.status, func.count()).group_by(Job.status))
                states = {state: count for state, count in rows}
            if set(states) == {"done"}:
                break
            await asyncio.sleep(0.05)
        await asyncio.gather(*(runner.stop() for runner in runners))
        await engine.dispose()
        return states

    assert asyncio.run(scenario()) == {"done": 101}
    assert ran == {n: 1 for n in range(1, 100)} | {0: 2}
