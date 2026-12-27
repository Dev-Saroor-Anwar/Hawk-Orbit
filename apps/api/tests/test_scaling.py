"""What makes it safe to run several copies of the API: shared sessions, health checks,
quick answers when busy, and nothing lost when a copy stops."""

import asyncio
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event, func, select
from sqlalchemy.engine import Engine
from sqlalchemy.exc import OperationalError
from sqlalchemy.exc import TimeoutError as NoFreeConnection

from app import main, redis_store
from app.config import get_settings
from app.dependencies import get_session
from app.models import AdminUser, PageView
from app.routes import health
from app.services import auth, error_rate, insights
from tests.conftest import ADMIN_EMAIL, ADMIN_PASSWORD
from tests.test_courses import STUDENT, sign_up
from tests.test_insights import BROWSER, view
from tests.test_redis import keys, redis_server  # noqa: F401

STUDENT_COOKIE = get_settings().student_cookie_name
ADMIN_COOKIE = get_settings().session_cookie_name


def in_session(client: TestClient, work):
    async def run():
        async with main.SessionLocal() as session:
            return await work(session)

    return client.portal.call(run)


# Sessions


@pytest.mark.parametrize("who", ["admin", "student"])
def test_signing_out_ends_the_session_for_a_copied_cookie(
    redis_server,  # noqa: F811
    client: TestClient,
    who: str,
) -> None:
    if who == "admin":
        cookie, me, out = ADMIN_COOKIE, "/auth/me", "/auth/logout"
        client.post("/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    else:
        cookie, me, out = STUDENT_COOKIE, "/students/me", "/students/logout"
        sign_up(client)
    copied = client.cookies[cookie]
    assert [key for key in keys(client, redis_server) if key.startswith("session:")]
    assert client.get(me).status_code == 200

    client.post(out)
    assert not [key for key in keys(client, redis_server) if key.startswith("session:")]
    client.cookies.set(cookie, copied)
    assert client.get(me).status_code == 401


def test_an_outage_signs_nobody_out(redis_server, client: TestClient) -> None:  # noqa: F811
    sign_up(client)
    redis_server.connected = False
    assert client.get("/students/me").status_code == 200
    client.post("/students/logout")
    # Signing in works during the outage too, and stays good after it.
    body = {key: STUDENT[key] for key in ("email", "password")}
    signed_in = client.post("/students/login", json=body)
    assert signed_in.status_code == 200, signed_in.text
    redis_server.connected = True
    assert client.get("/students/me").status_code == 200


def test_a_session_belongs_to_one_person(redis_server, client: TestClient) -> None:  # noqa: F811
    sign_up(client)
    session_id = auth.read_sign_in(client.cookies[STUDENT_COOKIE], "student").session_id
    assert client.portal.call(auth.sessions.is_open, session_id, "student 1")
    assert not client.portal.call(auth.sessions.is_open, session_id, "admin 1")


def test_a_new_password_signs_the_admin_out_everywhere(admin_client: TestClient) -> None:
    assert admin_client.get("/auth/me").status_code == 200
    in_session(
        admin_client,
        lambda s: auth.create_or_update_admin(s, ADMIN_EMAIL, "Admin", "another-password-9"),
    )
    assert admin_client.get("/auth/me").status_code == 401


def test_a_blocked_admin_is_signed_out(admin_client: TestClient) -> None:
    async def block(session) -> None:
        admin = await session.scalar(select(AdminUser))
        admin.is_active = False
        await session.commit()

    in_session(admin_client, block)
    assert admin_client.get("/auth/me").status_code == 401


# Health


@pytest.fixture
def _forget_ready(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    monkeypatch.setattr(health, "_ready_until", 0.0)
    yield


class FakeEngine:
    """Stands in for the database engine: answers, or refuses."""

    def __init__(self, up: bool) -> None:
        self.up, self.asked = up, 0

    def connect(self):
        self.asked += 1
        if not self.up:
            raise OperationalError("connect", None, ConnectionRefusedError())
        return self

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_) -> None: ...

    async def execute(self, _) -> None: ...


def test_ready_needs_the_database_and_running_does_not(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, _forget_ready: None
) -> None:
    down = FakeEngine(up=False)
    monkeypatch.setattr(health, "engine", down)
    assert client.get("/health/ready").status_code == 503
    assert client.get("/health").status_code == 200

    up = FakeEngine(up=True)
    monkeypatch.setattr(health, "engine", up)
    assert client.get("/health/ready").json() == {"status": "ready", "redis": "off"}
    client.get("/health/ready")
    assert up.asked == 1  # remembered for a moment


# Busy times


def test_no_free_connection_is_a_quick_503(client: TestClient) -> None:
    async def full():
        raise NoFreeConnection("QueuePool limit reached")
        yield

    client.app.dependency_overrides[get_session] = full
    response = client.get("/courses")
    assert response.status_code == 503
    assert response.headers["retry-after"] == "5"


def test_too_many_sign_ins_at_once_are_told_to_wait(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(auth, "_waiting", auth.PASSWORD_QUEUE_MAX)
    body = {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
    busy = client.post("/auth/login", json=body)
    assert busy.status_code == 503
    assert busy.headers["retry-after"] == "5"
    monkeypatch.setattr(auth, "_waiting", 0)
    assert client.post("/auth/login", json=body).status_code == 200


def test_only_a_few_passwords_are_checked_at_once(monkeypatch: pytest.MonkeyPatch) -> None:
    import threading
    import time

    now = most = 0
    lock = threading.Lock()

    def slow(*_) -> bool:
        nonlocal now, most
        with lock:
            now += 1
            most = max(most, now)
        time.sleep(0.02)
        with lock:
            now -= 1
        return True

    monkeypatch.setattr(auth, "verify_password", slow)

    async def rush() -> None:
        await asyncio.gather(*(auth.verify_password_async("a", "b") for _ in range(20)))

    asyncio.run(rush())
    assert most == auth.PASSWORD_THREADS


# Page views


def saved_views(client: TestClient) -> int:
    return in_session(client, lambda s: s.scalar(select(func.count()).select_from(PageView)))


def test_page_views_are_saved_together(client: TestClient) -> None:
    writes = 0

    def count(_conn, _cursor, statement, *_rest) -> None:
        nonlocal writes
        writes += statement.startswith("INSERT INTO page_views")

    event.listen(Engine, "before_cursor_execute", count)
    try:
        for _ in range(30):
            view(client, "/")
        client.portal.call(insights.counter._try_saving, main.SessionLocal)
    finally:
        event.remove(Engine, "before_cursor_execute", count)
    assert writes == 1
    assert saved_views(client) == 30


def test_a_full_batch_does_not_wait(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(insights, "VISIT_BATCH_SIZE", 3)
    for _ in range(3):
        view(client, "/")
    client.portal.call(asyncio.sleep, 0.1)
    assert saved_views(client) == 3


def test_stopping_saves_the_last_page_views(client: TestClient) -> None:
    view(client, "/")
    client.portal.call(insights.counter.stop, main.SessionLocal)
    assert saved_views(client) == 1


def test_page_views_wait_for_a_database_that_is_down(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(insights, "VISIT_WAITING_MAX", 5)

    class Broken:
        async def __aenter__(self):
            raise OperationalError("insert", None, ConnectionRefusedError())

        async def __aexit__(self, *_) -> None: ...

    for _ in range(8):
        assert client.post("/visits", json={"path": "/"}, headers=BROWSER).status_code == 204
    client.portal.call(insights.counter._try_saving, Broken)
    client.portal.call(insights.counter._try_saving, main.SessionLocal)
    assert saved_views(client) == 5


def test_redis_sessions_expire(redis_server, admin_client: TestClient) -> None:  # noqa: F811
    async def seconds_left() -> int:
        key = (await redis_store.run(lambda r: r.keys("session:*")))[0]
        return await redis_store.run(lambda r: r.ttl(key))

    hours = get_settings().session_hours
    assert 0 < admin_client.portal.call(seconds_left) <= hours * 3600


# Server errors


def test_server_errors_are_counted_for_the_deploy(client: TestClient) -> None:
    error_rate.reset()
    assert client.get("/health/errors").json() == {
        "server_errors_percent": 0.0,
        "enough_traffic": False,
    }
    for _ in range(18):
        client.get("/courses")
    client.get("/auth/me")  # a 401 is the visitor's mistake, not ours

    async def broken():
        raise NoFreeConnection("QueuePool limit reached")
        yield

    client.app.dependency_overrides[get_session] = broken
    client.get("/courses")
    assert client.get("/health/errors").json() == {
        "server_errors_percent": 5.0,
        "enough_traffic": True,
    }


def test_old_server_errors_are_forgotten(monkeypatch: pytest.MonkeyPatch) -> None:
    error_rate.reset()
    now = 1000.0
    monkeypatch.setattr(error_rate.time, "monotonic", lambda: now)
    for _ in range(30):
        error_rate.count(failed=True)
    assert error_rate.report() == {"server_errors_percent": 100.0, "enough_traffic": True}
    now += 301
    assert error_rate.report() == {"server_errors_percent": 0.0, "enough_traffic": False}
