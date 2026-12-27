"""How many SQL statements a request runs, and long lists one page at a time."""

import threading
import time
from collections.abc import Iterator
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.engine import Engine

from app.services import razorpay
from tests.test_applications import STUDENT as APPLICATION
from tests.test_courses import add_lesson, create_course, sign_up
from tests.test_payments import FakeRazorpay, paid_course, rzp  # noqa: F401  (fixtures)


@pytest.fixture
def queries() -> Iterator[SimpleNamespace]:
    seen = SimpleNamespace(count=0)

    def count(*_args) -> None:
        seen.count += 1

    event.listen(Engine, "before_cursor_execute", count)
    yield seen
    event.remove(Engine, "before_cursor_execute", count)


def test_my_courses_needs_the_same_queries_for_any_number_of_courses(
    admin_client: TestClient, queries: SimpleNamespace
) -> None:
    sign_up(admin_client)
    counts = []
    slugs = []
    for number in range(1, 7):
        course = create_course(admin_client, f"Course {number}", price_inr=0)
        lessons = add_lesson(admin_client, course["id"], "One")["lessons"]
        add_lesson(admin_client, course["id"], "Two")
        slugs.append(course["slug"])
        admin_client.post(f"/learn/courses/{course['slug']}/enroll")
        if number % 2:
            admin_client.post(
                f"/learn/courses/{course['slug']}/lessons/{lessons[0]['id']}/complete"
            )
        queries.count = 0
        mine = admin_client.get("/learn/courses").json()
        counts.append(queries.count)
        assert len(mine) == number
    # The student, courses, lessons, progress and certificates.
    assert counts == [5] * 6
    done = {item["course"]["slug"]: item["progress"]["lessons_done"] for item in mine}
    assert done == {slug: (index + 1) % 2 for index, slug in enumerate(slugs)}


def test_my_courses_shows_each_course_its_own_certificate(admin_client: TestClient) -> None:
    sign_up(admin_client)
    for title in ("Finished", "Started"):
        course = create_course(admin_client, title, price_inr=0)
        lesson = add_lesson(admin_client, course["id"], "One")["lessons"][0]
        admin_client.post(f"/learn/courses/{course['slug']}/enroll")
        if title == "Finished":
            admin_client.post(f"/learn/courses/{course['slug']}/lessons/{lesson['id']}/complete")
    mine = {c["course"]["title"]: c["progress"] for c in admin_client.get("/learn/courses").json()}
    assert mine["Finished"]["certificate"]["course_title"] == "Finished"
    assert mine["Started"]["certificate"] is None


def test_open_orders_are_asked_about_together(
    admin_client: TestClient,
    paid_course: dict,  # noqa: F811
    rzp: FakeRazorpay,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sign_up(admin_client)
    slug = paid_course["slug"]
    # A price change starts a new order each time, which leaves the old one open.
    for price in (499, 599, 699):
        admin_client.put(
            f"/admin/courses/{paid_course['id']}",
            data={"title": paid_course["title"], "price_inr": price, "is_published": True},
        )
        assert admin_client.post(f"/learn/courses/{slug}/checkout").status_code == 200
    assert len(rzp.orders) == 3

    running, most, lock = 0, 0, threading.Lock()

    def slow(order_id: str) -> list[dict]:
        nonlocal running, most
        with lock:
            running += 1
            most = max(most, running)
        time.sleep(0.1)
        with lock:
            running -= 1
        if order_id == "order_2":
            raise razorpay.RazorpayError("Could not reach Razorpay.")
        return rzp.order_payments(order_id)

    rzp.pay("order_1", "pay_1")
    monkeypatch.setattr(razorpay, "order_payments", slow)
    checked = admin_client.post(f"/learn/courses/{slug}/payment/check").json()
    assert most == 3
    # One order failing to load doesn't hide the payment on another.
    assert checked == {"enrolled": True, "status": "paid", "failure_reason": None}


# Pages


def test_applications_come_in_pages(client: TestClient, admin_client: TestClient) -> None:
    for number in range(5):
        body = {**APPLICATION, "name": f"Person {number}", "email": f"p{number}@example.com"}
        assert client.post("/applications", json=body).status_code == 201
    whole = admin_client.get("/admin/applications")
    assert len(whole.json()) == 5
    assert "X-Total-Count" not in whole.headers
    first_id = whole.json()[0]["id"]
    admin_client.patch(f"/admin/applications/{first_id}", json={"is_read": True})

    pages = [admin_client.get(f"/admin/applications?limit=2&offset={o}") for o in (0, 2, 4)]
    assert [len(page.json()) for page in pages] == [2, 2, 1]
    assert [a["id"] for page in pages for a in page.json()] == [a["id"] for a in whole.json()]
    assert {page.headers["X-Total-Count"] for page in pages} == {"5"}
    assert pages[0].headers["X-Unread-Count"] == "4"
    other = admin_client.get("/admin/applications?limit=2&kind=mentor")
    assert (other.json(), other.headers["X-Total-Count"]) == ([], "0")


def test_payments_come_in_pages(
    admin_client: TestClient,
    paid_course: dict,  # noqa: F811
    rzp: FakeRazorpay,  # noqa: F811
) -> None:
    for number in range(3):
        sign_up(admin_client, email=f"buyer{number}@example.com")
        admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout")
    whole = admin_client.get("/admin/payments").json()
    assert len(whole) == 3
    first = admin_client.get("/admin/payments?limit=2")
    last = admin_client.get("/admin/payments?limit=2&offset=2")
    assert first.json() + last.json() == whole
    assert first.headers["X-Total-Count"] == "3"
    found = admin_client.get("/admin/payments?limit=2&q=buyer1")
    assert [p["student_email"] for p in found.json()] == ["buyer1@example.com"]
    assert found.headers["X-Total-Count"] == "1"


def test_course_students_come_in_pages(admin_client: TestClient) -> None:
    course = create_course(admin_client, "Free", price_inr=0)
    lesson = add_lesson(admin_client, course["id"], "One")["lessons"][0]
    for number in range(3):
        sign_up(admin_client, email=f"student{number}@example.com")
        admin_client.post(f"/learn/courses/{course['slug']}/enroll")
        if number == 0:
            admin_client.post(f"/learn/courses/{course['slug']}/lessons/{lesson['id']}/complete")
    url = f"/admin/courses/{course['id']}/students"
    whole = admin_client.get(url).json()
    pages = [admin_client.get(f"{url}?limit=2&offset={offset}") for offset in (0, 2)]
    assert pages[0].json() + pages[1].json() == whole
    assert pages[0].headers["X-Total-Count"] == "3"
    assert whole[2]["lessons_done"] == 1 and whole[2]["certificate_code"]


@pytest.mark.parametrize("query", ["limit=0", "limit=201", "limit=5&offset=-1"])
def test_page_sizes_are_limited(admin_client: TestClient, query: str) -> None:
    assert admin_client.get(f"/admin/payments?{query}").status_code == 422


def test_the_browser_may_read_the_totals(client: TestClient) -> None:
    response = client.get("/health", headers={"Origin": "http://localhost:3000"})
    exposed = response.headers["access-control-expose-headers"]
    assert "X-Total-Count" in exposed and "Retry-After" in exposed
