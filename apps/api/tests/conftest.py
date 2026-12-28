import os
import tempfile
from collections.abc import AsyncIterator, Iterator

# Point the app at throwaway storage before it is imported.
os.environ["MEDIA_DIR"] = tempfile.mkdtemp(prefix="ho-media-")
os.environ["SECRET_KEY"] = "test-secret-key-for-the-test-suite-only"
# Tests that need Redis use a fake one (see test_redis.py), never a real server.
os.environ["REDIS_URL"] = ""
# Background jobs run right after the request that added them (see JobsClient).
os.environ["JOBS_IN_API"] = "false"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app import main  # noqa: E402
from app.database import Base  # noqa: E402
from app.dependencies import get_session  # noqa: E402
from app.main import app  # noqa: E402
from app.models import AdminUser  # noqa: E402
from app.services import insights, jobs, rate_limit, students  # noqa: E402
from app.services.auth import hash_password  # noqa: E402

ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "correct-horse-battery"


@pytest.fixture(autouse=True)
def _reset_rate_limits() -> Iterator[None]:
    rate_limit.reset_memory()
    yield
    rate_limit.reset_memory()


class InlineRunner(jobs.Runner):
    """Notes that there are new jobs, instead of running them in the background."""

    news = False

    def wake(self) -> None:
        self.news = True


class JobsClient(TestClient):
    """Runs the background jobs that a request added before returning its answer."""

    runner: InlineRunner
    # Emails to students about their own account, which are never really sent.
    outbox: list[dict]
    run_jobs = True

    def request(self, *args, **kwargs):
        response = super().request(*args, **kwargs)
        if self.run_jobs:
            self.portal.call(self.work)
        return response

    async def work(self) -> None:
        await jobs.announced()
        while self.runner.news:
            self.runner.news = False
            while (await self.runner.run_next())[0]:
                pass
            await jobs.announced()


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    engine = create_async_engine(
        "sqlite+aiosqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    sessions = async_sessionmaker(engine, expire_on_commit=False)

    async def override_session() -> AsyncIterator[AsyncSession]:
        async with sessions() as session:
            yield session

    async def setup() -> None:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as session:
            session.add(
                AdminUser(
                    email=ADMIN_EMAIL, name="Admin", password_hash=hash_password(ADMIN_PASSWORD)
                )
            )
            await session.commit()

    app.dependency_overrides[get_session] = override_session
    # What the app does by itself, such as saving page views, goes to the same database.
    monkeypatch.setattr(main, "SessionLocal", sessions)
    monkeypatch.setattr(insights, "counter", insights.ViewCounter())
    runner = InlineRunner(sessions, workers=0)
    runner.queue_filled = True
    with JobsClient(app) as test_client:
        test_client.runner = runner
        test_client.outbox = []
        monkeypatch.setattr(
            students, "send_email", lambda **email: test_client.outbox.append(email) or True
        )
        jobs._runners.add(runner)
        test_client.portal.call(setup)
        yield test_client
        jobs._runners.discard(runner)
    app.dependency_overrides.clear()


@pytest.fixture
def admin_client(client: TestClient) -> TestClient:
    response = client.post("/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert response.status_code == 200
    return client
