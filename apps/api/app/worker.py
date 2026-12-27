"""Runs background jobs in a process of its own, next to the API:

    uv run python -m app.worker

Start as many as you like, and set JOBS_IN_API=false on the API. SIGTERM or Ctrl+C lets
the jobs at hand finish first.
"""

import asyncio
import logging
import signal

from app import redis_store
from app.config import get_settings
from app.database import SessionLocal, engine
from app.services import job_handlers  # noqa: F401  (registers every kind of job)
from app.services.jobs import Runner

logger = logging.getLogger("app.worker")


async def main() -> None:
    stop = asyncio.Event()
    loop = asyncio.get_running_loop()
    for name in (signal.SIGTERM, signal.SIGINT):
        loop.add_signal_handler(name, stop.set)
    settings = get_settings()
    runner = Runner(SessionLocal, workers=settings.job_workers, listen=True)
    runner.start()
    logger.info("Waiting for jobs, %s at a time.", settings.job_workers)
    await stop.wait()
    logger.info("Stopping.")
    await runner.stop()
    await redis_store.close()
    await engine.dispose()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
    # httpx logs every address it calls.
    logging.getLogger("httpx").setLevel(logging.WARNING)
    asyncio.run(main())
