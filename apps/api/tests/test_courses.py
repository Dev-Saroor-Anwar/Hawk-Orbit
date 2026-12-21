import hashlib
import hmac
import json

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.services import learning as learning_service
from app.services import payments as payment_service
from app.services.video import parse_video_url

STUDENT = {"name": "Asha Verma", "email": "asha@example.com", "password": "a-long-password"}


@pytest.fixture(autouse=True)
def _reset_limits():
    learning_service.reset_rate_limit()
    yield
    learning_service.reset_rate_limit()


def create_course(client: TestClient, title: str = "Digital Basics", **fields) -> dict:
    data = {"title": title, "is_published": "true"} | {k: str(v) for k, v in fields.items()}
    response = client.post("/admin/courses", data=data)
    assert response.status_code == 201, response.text
    return response.json()


def add_lesson(client: TestClient, course_id: int, title: str, **fields) -> dict:
    data = {"title": title, "video_url": "https://youtu.be/dQw4w9WgXcQ"} | {
        k: str(v) for k, v in fields.items()
    }
    response = client.post(f"/admin/courses/{course_id}/lessons", data=data)
    assert response.status_code == 201, response.text
    return response.json()


def sign_up(client: TestClient, **overrides) -> dict:
    response = client.post("/students/signup", json=STUDENT | overrides)
    assert response.status_code == 201, response.text
    return response.json()


@pytest.mark.parametrize(
    ("url", "provider", "embed"),
    [
        (
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10",
            "youtube",
            "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1",
        ),
        ("https://youtu.be/dQw4w9WgXcQ", "youtube", None),
        ("https://youtube.com/shorts/dQw4w9WgXcQ", "youtube", None),
        ("https://vimeo.com/76979871", "vimeo", "https://player.vimeo.com/video/76979871"),
        (
            "https://vimeo.com/76979871/abc123def0",
            "vimeo",
            "https://player.vimeo.com/video/76979871?h=abc123def0",
        ),
        (
            "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing",
            "drive",
            "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/preview",
        ),
        ("https://media.example.org/lessons/intro.mp4", "file", None),
    ],
)
def test_video_links(url: str, provider: str, embed: str | None) -> None:
    video = parse_video_url(url)
    assert video is not None and video.provider == provider
    if embed:
        assert video.embed_url == embed


@pytest.mark.parametrize(
    "url",
    ["", "not a link", "http://media.example.org/a.mp4", "https://example.org/page", "ftp://x/y"],
)
def test_unsupported_video_links(url: str) -> None:
    assert parse_video_url(url) is None


def test_admin_courses_require_login(client: TestClient) -> None:
    assert client.get("/admin/courses").status_code == 401
    assert client.post("/admin/courses", data={"title": "X"}).status_code == 401
    assert client.get("/admin/courses/categories").status_code == 401
    assert client.get("/admin/payments").status_code == 401


def test_categories_and_filtering(admin_client: TestClient) -> None:
    category = admin_client.post("/admin/courses/categories", data={"name": "Web & Design"})
    assert category.status_code == 201
    category = category.json()
    assert category["slug"] == "web-and-design"
    duplicate = admin_client.post("/admin/courses/categories", data={"name": "web & design"})
    assert duplicate.status_code == 422

    create_course(admin_client, "HTML for Beginners", category_id=category["id"])
    create_course(admin_client, "Typing", is_published="false")

    public = admin_client.get("/courses/categories").json()
    assert [c["slug"] for c in public] == ["web-and-design"]
    assert public[0]["course_count"] == 1
    assert [c["title"] for c in admin_client.get("/courses").json()] == ["HTML for Beginners"]
    assert admin_client.get("/courses?category=web-and-design").json()[0]["category"]["name"] == (
        "Web & Design"
    )
    assert admin_client.get("/courses?category=other").json() == []
    assert len(admin_client.get("/admin/courses").json()) == 2

    assert admin_client.delete(f"/admin/courses/categories/{category['id']}").status_code == 204
    assert admin_client.get("/courses").json()[0]["category"] is None


def test_hidden_course_is_not_public(admin_client: TestClient) -> None:
    course = create_course(admin_client, "Draft", is_published="false")
    assert admin_client.get(f"/courses/{course['slug']}").status_code == 404


def test_lessons_hide_videos_until_enrolled(admin_client: TestClient) -> None:
    course = create_course(admin_client)
    add_lesson(admin_client, course["id"], "Welcome", is_preview="true", duration_minutes=5)
    detail = add_lesson(admin_client, course["id"], "Files and folders", duration_minutes=20)
    assert [lesson["title"] for lesson in detail["lessons"]] == ["Welcome", "Files and folders"]

    bad = admin_client.post(
        f"/admin/courses/{course['id']}/lessons",
        data={"title": "Bad", "video_url": "https://example.org/page"},
    )
    assert bad.status_code == 422

    public = admin_client.get(f"/courses/{course['slug']}").json()
    assert public["lesson_count"] == 2 and public["total_minutes"] == 25
    assert public["lessons"][0]["video"]["provider"] == "youtube"
    assert public["lessons"][1]["video"] is None
    assert public["payments_enabled"] is False


def test_reorder_and_delete_lessons(admin_client: TestClient) -> None:
    course = create_course(admin_client)
    first = add_lesson(admin_client, course["id"], "One")["lessons"][0]["id"]
    second = add_lesson(admin_client, course["id"], "Two")["lessons"][1]["id"]

    reordered = admin_client.put(
        f"/admin/courses/{course['id']}/lessons/order", json={"lesson_ids": [second, first]}
    )
    assert [lesson["title"] for lesson in reordered.json()["lessons"]] == ["Two", "One"]
    partial = admin_client.put(
        f"/admin/courses/{course['id']}/lessons/order", json={"lesson_ids": [second]}
    )
    assert partial.status_code == 422

    updated = admin_client.put(
        f"/admin/courses/lessons/{first}",
        data={"title": "One, renamed", "video_url": "https://vimeo.com/76979871"},
    )
    assert updated.json()["lessons"][1]["video"]["provider"] == "vimeo"
    remaining = admin_client.delete(f"/admin/courses/lessons/{second}").json()["lessons"]
    assert [lesson["title"] for lesson in remaining] == ["One, renamed"]


def test_student_accounts(client: TestClient) -> None:
    student = sign_up(client)
    assert student["email"] == "asha@example.com"
    assert client.get("/students/me").json()["name"] == "Asha Verma"

    duplicate = client.post("/students/signup", json=STUDENT | {"email": "ASHA@example.com"})
    assert duplicate.status_code == 409
    short = client.post(
        "/students/signup", json=STUDENT | {"email": "b@example.com", "password": "x"}
    )
    assert short.status_code == 422

    client.post("/students/logout")
    assert client.get("/students/me").status_code == 401
    wrong = client.post("/students/login", json={"email": STUDENT["email"], "password": "nope"})
    assert wrong.status_code == 401
    ok = client.post(
        "/students/login", json={"email": STUDENT["email"], "password": STUDENT["password"]}
    )
    assert ok.status_code == 200


def test_student_session_does_not_open_admin_panel(client: TestClient) -> None:
    sign_up(client)
    token = client.cookies.get(get_settings().student_cookie_name)
    client.cookies.set(get_settings().session_cookie_name, token)
    assert client.get("/auth/me").status_code == 401
    assert client.get("/admin/courses").status_code == 401


def test_sign_in_is_rate_limited(client: TestClient) -> None:
    for _ in range(10):
        client.post("/students/login", json={"email": "x@example.com", "password": "nope"})
    blocked = client.post("/students/login", json={"email": "x@example.com", "password": "nope"})
    assert blocked.status_code == 429


def test_finishing_every_lesson_issues_a_certificate(admin_client: TestClient) -> None:
    course = create_course(admin_client, instructor="R. Khan")
    lessons = [
        add_lesson(admin_client, course["id"], "One")["lessons"][0]["id"],
        add_lesson(admin_client, course["id"], "Two")["lessons"][1]["id"],
    ]
    slug = course["slug"]
    client = admin_client  # the same browser signs in as a student too
    sign_up(client)

    assert client.get(f"/learn/courses/{slug}").status_code == 403
    assert client.get(f"/learn/courses/{slug}/status").json() == {
        "enrolled": False,
        "progress": None,
    }
    blocked = client.post(f"/learn/courses/{slug}/lessons/{lessons[0]}/complete")
    assert blocked.status_code == 403

    joined = client.post(f"/learn/courses/{slug}/enroll").json()
    assert joined["lessons"][1]["video"]["embed_url"].startswith("https://www.youtube-nocookie")
    assert joined["progress"] == {
        "lessons_done": 0,
        "lesson_count": 2,
        "completed_at": None,
        "certificate": None,
    }
    assert client.post(f"/learn/courses/{slug}/enroll").status_code == 200

    halfway = client.post(f"/learn/courses/{slug}/lessons/{lessons[0]}/complete").json()
    assert halfway["progress"]["lessons_done"] == 1
    assert halfway["progress"]["certificate"] is None
    assert halfway["lessons"][0]["is_done"] is True

    done = client.post(f"/learn/courses/{slug}/lessons/{lessons[1]}/complete").json()
    certificate = done["progress"]["certificate"]
    assert done["progress"]["completed_at"] is not None
    assert certificate["student_name"] == "Asha Verma"
    assert certificate["course_title"] == "Digital Basics"
    assert certificate["code"].startswith("HO-")

    # Marking a lesson again keeps the same certificate.
    again = client.post(f"/learn/courses/{slug}/lessons/{lessons[1]}/complete").json()
    assert again["progress"]["certificate"]["code"] == certificate["code"]

    public = client.get(f"/certificates/{certificate['code'].lower()}")
    assert public.status_code == 200 and public.json()["course_slug"] == slug
    assert client.get("/certificates/HO-NOPE").status_code == 404

    mine = client.get("/learn/courses").json()
    assert mine[0]["course"]["slug"] == slug and mine[0]["progress"]["lessons_done"] == 2
    assert client.get("/learn/certificates").json()[0]["code"] == certificate["code"]

    students = client.get(f"/admin/courses/{course['id']}/students").json()
    assert (
        students[0]["lessons_done"] == 2 and students[0]["certificate_code"] == certificate["code"]
    )

    # Certificates outlive their course.
    assert client.delete(f"/admin/courses/{course['id']}").status_code == 204
    assert client.get(f"/certificates/{certificate['code']}").json()["course_slug"] is None


def test_paid_course_cannot_be_joined_for_free(admin_client: TestClient) -> None:
    course = create_course(admin_client, price_inr=499)
    sign_up(admin_client)
    assert admin_client.post(f"/learn/courses/{course['slug']}/enroll").status_code == 402
    # Without Razorpay keys, checkout is unavailable.
    assert admin_client.post(f"/learn/courses/{course['slug']}/checkout").status_code == 503


@pytest.fixture
def razorpay(monkeypatch: pytest.MonkeyPatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "razorpay_key_id", "rzp_test_key")
    monkeypatch.setattr(settings, "razorpay_key_secret", "test_secret")
    monkeypatch.setattr(settings, "razorpay_webhook_secret", "hook_secret")
    orders: list[dict] = []

    def fake_order(amount_paise: int, receipt: str, notes: dict) -> str:
        orders.append({"amount": amount_paise, "receipt": receipt})
        return f"order_{len(orders)}"

    monkeypatch.setattr(payment_service, "create_razorpay_order", fake_order)
    return orders


def _sign(secret: str, message: str) -> str:
    return hmac.new(secret.encode(), message.encode(), hashlib.sha256).hexdigest()


def test_buying_a_course_with_razorpay(admin_client: TestClient, razorpay: list) -> None:
    course = create_course(admin_client, price_inr=499)
    slug = course["slug"]
    assert admin_client.get(f"/courses/{slug}").json()["payments_enabled"] is True
    assert admin_client.post(f"/learn/courses/{slug}/checkout").status_code == 401
    sign_up(admin_client)

    checkout = admin_client.post(f"/learn/courses/{slug}/checkout").json()
    assert checkout["amount_paise"] == 49900 and checkout["key_id"] == "rzp_test_key"
    assert razorpay[0]["amount"] == 49900

    forged = admin_client.post(
        f"/learn/courses/{slug}/payment",
        json={
            "razorpay_order_id": checkout["order_id"],
            "razorpay_payment_id": "pay_1",
            "razorpay_signature": "0" * 64,
        },
    )
    assert forged.status_code == 400
    assert admin_client.get(f"/learn/courses/{slug}").status_code == 403

    paid = admin_client.post(
        f"/learn/courses/{slug}/payment",
        json={
            "razorpay_order_id": checkout["order_id"],
            "razorpay_payment_id": "pay_1",
            "razorpay_signature": _sign("test_secret", f"{checkout['order_id']}|pay_1"),
        },
    )
    assert paid.status_code == 200, paid.text
    assert paid.json()["progress"]["lessons_done"] == 0
    assert admin_client.post(f"/learn/courses/{slug}/checkout").status_code == 409

    payments = admin_client.get("/admin/payments").json()
    assert payments[0]["status"] == "paid" and payments[0]["amount_inr"] == 499


def test_razorpay_webhook_enrols_the_buyer(admin_client: TestClient, razorpay: list) -> None:
    course = create_course(admin_client, price_inr=299)
    sign_up(admin_client)
    checkout = admin_client.post(f"/learn/courses/{course['slug']}/checkout").json()

    body = json.dumps(
        {
            "event": "payment.captured",
            "payload": {"payment": {"entity": {"id": "pay_9", "order_id": checkout["order_id"]}}},
        }
    )
    bad = admin_client.post(
        "/payments/razorpay/webhook",
        content=body,
        headers={"X-Razorpay-Signature": "bad"},
    )
    assert bad.status_code == 400
    good = admin_client.post(
        "/payments/razorpay/webhook",
        content=body,
        headers={"X-Razorpay-Signature": _sign("hook_secret", body)},
    )
    assert good.status_code == 204
    assert admin_client.get(f"/learn/courses/{course['slug']}").status_code == 200


def test_course_cover_image(admin_client: TestClient) -> None:
    from tests.test_gallery import make_jpeg, media_file

    created = admin_client.post(
        "/admin/courses",
        data={"title": "With cover"},
        files={"cover": ("c.jpg", make_jpeg((2400, 1600)), "image/jpeg")},
    ).json()
    assert created["is_published"] is False
    cover = created["cover_url"]
    assert cover.endswith(".webp") and media_file(cover).exists()

    kept = admin_client.put(f"/admin/courses/{created['id']}", data={"title": "Renamed"}).json()
    assert kept["cover_url"] == cover and kept["slug"] == "renamed"

    removed = admin_client.put(
        f"/admin/courses/{created['id']}", data={"title": "Renamed", "remove_cover": "true"}
    ).json()
    assert removed["cover_url"] is None and not media_file(cover).exists()
