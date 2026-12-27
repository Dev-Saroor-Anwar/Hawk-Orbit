"""Traffic limits and cached public pages, with Redis on, off and unreachable."""

from collections.abc import Iterator
from types import SimpleNamespace

import pytest
from fakeredis import FakeAsyncRedis, FakeServer
from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.engine import Engine

from app import redis_store
from app.config import get_settings
from app.constants import FLOOD_WINDOW_SECONDS
from app.services import cache, rate_limit
from app.services import courses as course_service
from tests.conftest import ADMIN_EMAIL, ADMIN_PASSWORD
from tests.test_applications import STUDENT as APPLICATION
from tests.test_courses import add_lesson, create_course, sign_up
from tests.test_payments import FakeRazorpay, paid_course, rzp, webhook  # noqa: F401

ORIGIN = {"Origin": "http://localhost:3000"}


@pytest.fixture
def redis_server(monkeypatch: pytest.MonkeyPatch) -> FakeServer:
    """A fake Redis. Must be asked for before ``client``, so the app starts with it."""
    server = FakeServer()
    monkeypatch.setattr(get_settings(), "redis_url", "redis://fake:6379/0")
    monkeypatch.setattr(redis_store, "_new_client", lambda *_: FakeAsyncRedis(server=server))
    monkeypatch.setattr(redis_store, "RETRY_SECONDS", 0)
    return server


@pytest.fixture
def queries() -> Iterator[SimpleNamespace]:
    """Counts the SQL statements run."""
    seen = SimpleNamespace(count=0)

    def count(*_args) -> None:
        seen.count += 1

    event.listen(Engine, "before_cursor_execute", count)
    yield seen
    event.remove(Engine, "before_cursor_execute", count)


def keys(client: TestClient, server: FakeServer) -> list[str]:
    async def read() -> list[str]:
        return [key.decode() for key in await FakeAsyncRedis(server=server).keys("*")]

    return client.portal.call(read)


def forget_memory_limits() -> None:
    """What a restart, or a second copy of the API, would know: nothing."""
    rate_limit.reset_memory()


# Health


def test_health_says_whether_redis_answers(redis_server: FakeServer, client: TestClient) -> None:
    assert client.get("/health").json() == {"status": "ok", "redis": "ok"}
    redis_server.connected = False
    down = client.get("/health")
    # Still healthy: the site works without Redis, so the host must not restart the API.
    assert down.status_code == 200
    assert down.json() == {"status": "ok", "redis": "down"}


# Limits


def login(client: TestClient, password: str = "wrong-password") -> int:
    body = {"email": ADMIN_EMAIL, "password": password}
    return client.post("/auth/login", json=body).status_code


def test_admin_block_survives_a_restart(redis_server: FakeServer, client: TestClient) -> None:
    assert [login(client) for _ in range(5)] == [401] * 5
    forget_memory_limits()
    blocked = client.post("/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert blocked.status_code == 429
    assert "15 minutes" in blocked.json()["detail"]
    assert 0 < int(blocked.headers["Retry-After"]) <= 900


def test_signing_in_clears_mistakes_in_redis(redis_server: FakeServer, client: TestClient) -> None:
    for _ in range(3):
        assert [login(client) for _ in range(4)] == [401] * 4
        assert login(client, ADMIN_PASSWORD) == 200


def test_student_limit_is_shared_through_redis(
    redis_server: FakeServer, client: TestClient
) -> None:
    body = {"email": "x@example.com", "password": "nope"}
    for _ in range(10):
        assert client.post("/students/login", json=body).status_code == 401
    forget_memory_limits()
    blocked = client.post("/students/login", json=body)
    assert blocked.status_code == 429
    assert 0 < int(blocked.headers["Retry-After"]) <= 600
    classmate = body | {"email": "classmate@example.com"}
    assert client.post("/students/login", json=classmate).status_code == 401


def test_refused_tries_do_not_use_up_the_shared_address_limit(
    redis_server: FakeServer, client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("app.services.applications.APPLICATION_RATE_LIMIT", 6)
    codes = [client.post("/applications", json=APPLICATION).status_code for _ in range(20)]
    assert codes == [201] * 5 + [429] * 15
    classmate = APPLICATION | {"email": "classmate@example.com"}
    assert client.post("/applications", json=classmate).status_code == 201


def test_redis_keeps_no_emails_or_addresses(redis_server: FakeServer, client: TestClient) -> None:
    login(client)
    client.post("/applications", json=APPLICATION)
    names = " ".join(keys(client, redis_server))
    assert "limit:" in names
    assert "@" not in names and "testclient" not in names


def test_limits_still_work_when_redis_goes_down(
    redis_server: FakeServer, client: TestClient
) -> None:
    redis_server.connected = False
    assert [login(client) for _ in range(6)] == [401] * 5 + [429]
    codes = [client.post("/applications", json=APPLICATION).status_code for _ in range(6)]
    assert codes == [201] * 5 + [429]


# Overall traffic limit


@pytest.mark.parametrize("with_redis", [True, False])
def test_a_flood_from_one_address_is_slowed(
    with_redis: bool, request: pytest.FixtureRequest, monkeypatch: pytest.MonkeyPatch
) -> None:
    if with_redis:
        request.getfixturevalue("redis_server")
    client: TestClient = request.getfixturevalue("client")
    monkeypatch.setattr(get_settings(), "requests_per_minute", 3)
    monkeypatch.setattr(rate_limit.time, "time", lambda: 1_800_000_000.0)
    assert [client.get("/team").status_code for _ in range(3)] == [200] * 3
    blocked = client.get("/team", headers=ORIGIN)
    assert blocked.status_code == 429
    assert "Too many requests" in blocked.json()["detail"]
    assert 0 < int(blocked.headers["Retry-After"]) <= FLOOD_WINDOW_SECONDS
    # Without this header the browser hides the message from the website.
    assert blocked.headers["access-control-allow-origin"] == ORIGIN["Origin"]

    # Never refused: the host's health check and Razorpay telling us about a payment.
    assert client.get("/health").status_code == 200
    assert client.post("/payments/razorpay/webhook", content=b"{}").status_code != 429

    monkeypatch.setattr(rate_limit.time, "time", lambda: 1_800_000_060.0)
    assert client.get("/team").status_code == 200


def test_the_overall_limit_can_be_turned_off(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "requests_per_minute", 0)
    assert client.get("/team").status_code == 200


# Cached public pages

PUBLIC_PATHS = [
    "/team",
    "/site-images",
    "/gallery/categories",
    "/gallery/photos?limit=500",
    "/gallery/photos?featured=true&limit=5",
    "/gallery/albums",
    "/courses/categories",
    "/courses",
    "/courses/digital-basics",
]


@pytest.mark.parametrize("path", PUBLIC_PATHS)
def test_second_read_skips_the_database(
    redis_server: FakeServer, admin_client: TestClient, queries: SimpleNamespace, path: str
) -> None:
    create_course(admin_client)
    admin_client.post("/admin/team", data={"name": "Asha", "description": "Teacher"})
    first = admin_client.get(path)
    assert first.status_code == 200
    queries.count = 0
    second = admin_client.get(path)
    assert queries.count == 0
    assert second.json() == first.json()
    assert second.headers["content-type"] == first.headers["content-type"] == "application/json"


def test_cached_course_matches_the_uncached_one(
    redis_server: FakeServer, admin_client: TestClient
) -> None:
    create_course(admin_client, summary="हिन्दी", price_inr=499)
    admin_client.get("/courses/digital-basics")
    cached = admin_client.get("/courses/digital-basics").json()
    redis_server.connected = False
    assert admin_client.get("/courses/digital-basics").json() == cached


def test_admin_changes_show_at_once(redis_server: FakeServer, admin_client: TestClient) -> None:
    course = create_course(admin_client, "Old title")
    assert [c["title"] for c in admin_client.get("/courses").json()] == ["Old title"]
    changed = admin_client.put(
        f"/admin/courses/{course['id']}", data={"title": "New title", "is_published": "true"}
    )
    assert changed.status_code == 200
    assert [c["title"] for c in admin_client.get("/courses").json()] == ["New title"]
    admin_client.delete(f"/admin/courses/{course['id']}")
    assert admin_client.get("/courses").json() == []


def test_visitors_cannot_empty_the_cache(
    redis_server: FakeServer, client: TestClient, queries: SimpleNamespace
) -> None:
    client.get("/team")
    assert client.post("/admin/team", data={"name": "X"}).status_code == 401
    queries.count = 0
    client.get("/team")
    assert queries.count == 0


def test_a_read_that_overlaps_a_change_is_not_kept(
    redis_server: FakeServer, admin_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A visitor's read starts, an admin saves, then the read finishes with old data."""
    create_course(admin_client, "Old title")
    real = course_service.list_courses

    async def slow_read(*args, **kwargs):
        result = await real(*args, **kwargs)
        await cache.clear()
        return result

    monkeypatch.setattr(course_service, "list_courses", slow_read)
    admin_client.get("/courses")
    assert "cache:courses" in keys(admin_client, redis_server)
    assert admin_client.portal.call(cache.read, "courses")[1] is None


def test_changes_made_while_redis_is_down_are_not_hidden(
    redis_server: FakeServer, admin_client: TestClient
) -> None:
    course = create_course(admin_client, "Old title")
    admin_client.get("/courses")
    redis_server.connected = False
    admin_client.put(
        f"/admin/courses/{course['id']}", data={"title": "New title", "is_published": "true"}
    )
    redis_server.connected = True
    assert [c["title"] for c in admin_client.get("/courses").json()] == ["New title"]


def test_odd_queries_do_not_fill_redis(redis_server: FakeServer, client: TestClient) -> None:
    before = len(keys(client, redis_server))
    for n in range(5):
        client.get(f"/gallery/photos?category=made-up-{n}")
        client.get(f"/gallery/photos?limit=5&offset={n + 1}")
        client.get(f"/gallery/photos?limit={n + 200}")
        client.get(f"/courses?category=made-up-{n}")
        assert client.get(f"/courses/made-up-{n}").status_code == 404
    grown = [k for k in keys(client, redis_server) if "cache:" in k]
    assert len(grown) <= before


def test_pages_work_when_redis_goes_down(
    redis_server: FakeServer, admin_client: TestClient
) -> None:
    create_course(admin_client)
    redis_server.connected = False
    for path in PUBLIC_PATHS:
        assert admin_client.get(path).status_code == 200


def test_a_dead_redis_is_not_asked_every_time(
    redis_server: FakeServer, client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(redis_store, "RETRY_SECONDS", 30)
    redis_server.connected = False
    client.get("/team")
    calls = []

    async def operation(_redis) -> None:
        calls.append(1)

    with pytest.raises(redis_store.RedisUnavailable):
        client.portal.call(redis_store.run, operation)
    assert calls == []


# A student's own answers


def join(client: TestClient, title: str) -> tuple[str, int]:
    course = create_course(client, title, price_inr=0)
    lesson = add_lesson(client, course["id"], "One")["lessons"][0]
    assert client.post(f"/learn/courses/{course['slug']}/enroll").status_code == 200
    return course["slug"], lesson["id"]


def test_my_courses_are_kept_per_student(
    redis_server: FakeServer, admin_client: TestClient, queries: SimpleNamespace
) -> None:
    asha = sign_up(admin_client, email="asha@example.com")
    join(admin_client, "First")
    fresh = admin_client.get("/learn/courses")
    # The first read also made the student's edition, so the second one stores the answer.
    admin_client.get("/learn/courses")
    queries.count = 0
    kept = admin_client.get("/learn/courses")
    # Only the check of who is signed in.
    assert queries.count == 1
    assert kept.json() == fresh.json()
    assert f"cache:student:{asha['id']}:my-courses" in keys(admin_client, redis_server)

    # Someone else on the same computer gets their own, empty, list.
    sign_up(admin_client, email="ravi@example.com")
    assert admin_client.get("/learn/courses").json() == []
    admin_client.post("/students/logout")
    assert admin_client.get("/learn/courses").status_code == 401


def test_a_students_changes_show_at_once(
    redis_server: FakeServer, admin_client: TestClient
) -> None:
    sign_up(admin_client)
    slug, lesson_id = join(admin_client, "First")
    for _ in range(2):
        before = admin_client.get("/learn/courses").json()
    assert before[0]["progress"]["lessons_done"] == 0
    admin_client.post(f"/learn/courses/{slug}/lessons/{lesson_id}/complete")
    progress = admin_client.get("/learn/courses").json()[0]["progress"]
    assert progress["lessons_done"] == 1 and progress["certificate"]
    join(admin_client, "Second")
    assert len(admin_client.get("/learn/courses").json()) == 2


def test_one_students_change_leaves_others_cached(
    redis_server: FakeServer, client: TestClient
) -> None:
    async def scenario() -> list[bool]:
        await cache.clear()
        for student in (1, 2):
            await cache.forget_student(student)
            edition, _ = await cache.read("x", student)
            await redis_store.run(
                lambda r, s=student, e=edition: r.set(f"cache:student:{s}:x", e + b"\nkept")
            )
        await cache.forget_student(1)
        return [(await cache.read("x", student))[1] is not None for student in (1, 2)]

    assert client.portal.call(scenario) == [False, True]


def test_a_students_change_made_while_redis_is_down_is_not_hidden(
    redis_server: FakeServer, admin_client: TestClient
) -> None:
    sign_up(admin_client)
    slug, lesson_id = join(admin_client, "First")
    for _ in range(2):
        admin_client.get("/learn/courses")
    redis_server.connected = False
    admin_client.post(f"/learn/courses/{slug}/lessons/{lesson_id}/complete")
    assert admin_client.get("/learn/courses").json()[0]["progress"]["lessons_done"] == 1
    redis_server.connected = True
    assert admin_client.get("/learn/courses").json()[0]["progress"]["lessons_done"] == 1


def test_a_payment_shows_in_my_courses_at_once(
    redis_server: FakeServer,
    admin_client: TestClient,
    paid_course: dict,  # noqa: F811
    rzp: FakeRazorpay,  # noqa: F811
) -> None:
    sign_up(admin_client)
    for _ in range(2):
        assert admin_client.get("/learn/courses").json() == []
    order = admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout").json()["order_id"]
    paid = webhook(
        admin_client, "payment.captured", {"payment": {"entity": rzp.pay(order, "pay_1")}}
    )
    assert paid.status_code == 204
    assert len(admin_client.get("/learn/courses").json()) == 1


def test_visit_statistics_are_kept_and_need_an_admin(
    redis_server: FakeServer, admin_client: TestClient, queries: SimpleNamespace
) -> None:
    first = admin_client.get("/admin/visits?days=7").json()
    queries.count = 0
    assert admin_client.get("/admin/visits?days=7").json() == first
    assert queries.count == 1
    admin_client.post("/auth/logout")
    assert admin_client.get("/admin/visits?days=7").status_code == 401


def test_each_kind_of_answer_expires(redis_server: FakeServer, admin_client: TestClient) -> None:
    for path in ("/team", "/gallery/albums", "/courses", "/admin/visits"):
        admin_client.get(path)

    async def times() -> list[int]:
        redis = FakeAsyncRedis(server=redis_server)
        names = ("team", "albums", "courses", "admin:visits:30")
        return [await redis.ttl(f"cache:{name}") for name in names]

    assert admin_client.portal.call(times) == [3600, 1800, 300, 60]
