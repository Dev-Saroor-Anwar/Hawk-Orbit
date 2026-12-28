"""Uploaded lecture videos, four-month access to paid courses and renewals."""

from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.database import utcnow
from app.routes import videos
from app.services import access
from app.services import payments as payment_service
from app.services.auth import create_token
from tests import test_payments
from tests.test_courses import add_lesson, create_course, sign_up
from tests.test_payments import FakeRazorpay, confirmation, webhook

# The same Razorpay stand-in and outbox as the payment tests.
rzp = test_payments.rzp
emails = test_payments.emails

MP4 = b"\x00\x00\x00\x18ftypmp42" + bytes(range(256)) * 40


@pytest.fixture(autouse=True)
def _private_dir(tmp_path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(get_settings(), "private_media_dir", tmp_path / "private")
    return tmp_path / "private"


def travel(monkeypatch: pytest.MonkeyPatch, days: int) -> None:
    """Move the access clock forward."""
    later = utcnow() + timedelta(days=days)
    monkeypatch.setattr(access, "utcnow", lambda: later)


def buy(client: TestClient, fake: FakeRazorpay, slug: str, payment_id: str) -> dict:
    checkout = client.post(f"/learn/courses/{slug}/checkout")
    assert checkout.status_code == 200, checkout.text
    order = checkout.json()
    fake.pay(order["order_id"], payment_id)
    paid = client.post(
        f"/learn/courses/{slug}/payment", json=confirmation(order["order_id"], payment_id)
    )
    assert paid.status_code == 200, paid.text
    return order


def upload_lesson(client: TestClient, course_id: int, title: str, **fields) -> dict:
    data = {"title": title} | {k: str(v) for k, v in fields.items()}
    response = client.post(
        f"/admin/courses/{course_id}/lessons",
        data=data,
        files={"video": ("lecture 1.mp4", MP4, "video/mp4")},
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_add_months_keeps_the_day_or_uses_the_month_end() -> None:
    assert access.add_months(datetime(2026, 12, 22, tzinfo=UTC), 4) == datetime(
        2027, 4, 22, tzinfo=UTC
    )
    assert access.add_months(datetime(2026, 10, 31, tzinfo=UTC), 4) == datetime(
        2027, 2, 28, tzinfo=UTC
    )


def test_purchase_lasts_four_months_then_renews_for_fifty(
    admin_client: TestClient,
    rzp: FakeRazorpay,
    emails: list,
    monkeypatch,
) -> None:
    course = create_course(admin_client, "Web Basics", price_inr=499)
    assert course["access_months"] == 4 and course["renewal_price_inr"] == 50
    lesson = add_lesson(admin_client, course["id"], "Welcome")["lessons"][0]["id"]
    slug = course["slug"]
    sign_up(admin_client)

    order = buy(admin_client, rzp, slug, "pay_1")
    assert order["kind"] == "purchase" and order["amount_paise"] == 49900
    status = admin_client.get(f"/learn/courses/{slug}/status").json()
    ends = datetime.fromisoformat(status["access"]["expires_at"])
    assert status["access"]["active"] and not status["access"]["can_renew"]
    assert access.add_months(utcnow(), 4) - ends < timedelta(minutes=1)
    assert "Access until" in emails[-1]["body"]

    # While access is current there is nothing to renew.
    assert admin_client.post(f"/learn/courses/{slug}/checkout").status_code == 409
    complete = admin_client.post(f"/learn/courses/{slug}/lessons/{lesson}/complete")
    assert complete.json()["progress"]["certificate"] is not None

    # Four months on: lessons lock, progress and certificate stay.
    travel(monkeypatch, 125)
    learn = admin_client.get(f"/learn/courses/{slug}").json()
    assert learn["access"] == learn["access"] | {"active": False, "can_renew": True}
    assert all(item["video"] is None for item in learn["lessons"])
    assert learn["progress"]["lessons_done"] == 1
    assert learn["progress"]["certificate"] is not None
    blocked = admin_client.post(f"/learn/courses/{slug}/lessons/{lesson}/complete")
    assert blocked.status_code == 403
    mine = admin_client.get("/learn/courses").json()
    assert mine[0]["access"]["active"] is False

    renewal = buy(admin_client, rzp, slug, "pay_2")
    assert renewal["kind"] == "renewal" and renewal["amount_paise"] == 5000
    after = admin_client.get(f"/learn/courses/{slug}").json()
    assert after["access"]["active"] and after["lessons"][0]["video"] is not None
    renewed_until = datetime.fromisoformat(after["access"]["expires_at"])
    assert renewed_until > ends + timedelta(days=100)
    assert "renewing" in emails[-1]["body"]

    payments = admin_client.get("/admin/payments").json()
    assert [p["kind"] for p in payments] == ["renewal", "purchase"]
    receipts = admin_client.get("/learn/payments").json()
    assert receipts[0]["amount_inr"] == 50


def test_renewing_early_adds_to_the_current_end(
    admin_client: TestClient,
    rzp: FakeRazorpay,
    emails: list,
    monkeypatch,
) -> None:
    course = create_course(admin_client, "Web Basics", price_inr=499, renewal_price_inr=75)
    sign_up(admin_client)
    buy(admin_client, rzp, course["slug"], "pay_1")
    first_end = datetime.fromisoformat(
        admin_client.get(f"/learn/courses/{course['slug']}/status").json()["access"]["expires_at"]
    )
    travel(monkeypatch, 110)  # about ten days before the end
    order = buy(admin_client, rzp, course["slug"], "pay_2")
    assert order["amount_paise"] == 7500
    new_end = admin_client.get(f"/learn/courses/{course['slug']}/status").json()["access"]
    assert datetime.fromisoformat(new_end["expires_at"]) == access.add_months(first_end, 4)


def _end(client: TestClient, slug: str) -> datetime:
    status = client.get(f"/learn/courses/{slug}/status").json()
    return datetime.fromisoformat(status["access"]["expires_at"])


def _early_renewal_order(client: TestClient, fake: FakeRazorpay, monkeypatch) -> tuple[str, str]:
    """A student who bought a course and, ten days before the end, opened a renewal."""
    course = create_course(client, "Web Basics", price_inr=499)
    sign_up(client)
    buy(client, fake, course["slug"], "pay_1")
    travel(monkeypatch, 110)
    order = client.post(f"/learn/courses/{course['slug']}/checkout").json()
    assert order["kind"] == "renewal"
    return course["slug"], order["order_id"]


def test_early_renewal_counts_when_the_tab_was_closed(
    admin_client: TestClient, rzp: FakeRazorpay, emails: list, monkeypatch
) -> None:
    slug, order_id = _early_renewal_order(admin_client, rzp, monkeypatch)
    first_end = _end(admin_client, slug)
    check = f"/learn/courses/{slug}/payment/check"

    # Not paid yet: nothing changes, and the student isn't told it was paid.
    pending = admin_client.post(check).json()
    assert pending["status"] == "pending" and pending["enrolled"] is True
    assert _end(admin_client, slug) == first_end

    # Paid, but the browser never reported back. Coming back to the course finds it.
    rzp.pay(order_id, "pay_2")
    sent = len(emails)
    for _ in range(3):
        assert admin_client.post(check).json()["status"] == "paid"
    assert _end(admin_client, slug) == access.add_months(first_end, 4)
    assert len(emails) == sent + 1


def test_early_renewal_is_found_weeks_later(
    admin_client: TestClient, rzp: FakeRazorpay, emails: list, monkeypatch
) -> None:
    slug, order_id = _early_renewal_order(admin_client, rzp, monkeypatch)
    rzp.pay(order_id, "pay_2")
    later = utcnow() + timedelta(days=30)
    monkeypatch.setattr(payment_service, "utcnow", lambda: later)
    travel(monkeypatch, 140)
    assert admin_client.get(f"/learn/courses/{slug}/status").json()["access"]["active"] is False
    assert admin_client.post(f"/learn/courses/{slug}/payment/check").json()["status"] == "paid"
    assert admin_client.get(f"/learn/courses/{slug}/status").json()["access"]["active"] is True


def test_early_renewal_reported_twice_is_added_once(
    admin_client: TestClient, rzp: FakeRazorpay, emails: list, monkeypatch
) -> None:
    slug, order_id = _early_renewal_order(admin_client, rzp, monkeypatch)
    first_end = _end(admin_client, slug)
    entity = rzp.pay(order_id, "pay_2")
    assert (
        webhook(admin_client, "payment.captured", {"payment": {"entity": entity}}).status_code
        == 204
    )
    # The page that was still waiting hears that it is paid.
    assert admin_client.post(f"/learn/courses/{slug}/payment/check").json()["status"] == "paid"
    admin_client.post(f"/learn/courses/{slug}/payment", json=confirmation(order_id, "pay_2"))
    assert _end(admin_client, slug) == access.add_months(first_end, 4)


def test_courses_without_a_time_limit_and_free_courses_never_expire(
    admin_client: TestClient,
    rzp: FakeRazorpay,
    emails: list,
    monkeypatch,
) -> None:
    lifetime = create_course(admin_client, "Lifetime", price_inr=299, access_months=0)
    free = create_course(admin_client, "Free one")
    add_lesson(admin_client, free["id"], "Hello")
    sign_up(admin_client)
    buy(admin_client, rzp, lifetime["slug"], "pay_1")
    assert admin_client.post(f"/learn/courses/{free['slug']}/enroll").status_code == 200
    travel(monkeypatch, 3000)
    for course in (lifetime, free):
        state = admin_client.get(f"/learn/courses/{course['slug']}/status").json()["access"]
        assert state["active"] and state["expires_at"] is None and not state["can_renew"]


def test_a_free_renewal_adds_one_period(
    admin_client: TestClient, rzp: FakeRazorpay, monkeypatch
) -> None:
    course = create_course(admin_client, price_inr=499, renewal_price_inr=0)
    slug = course["slug"]
    sign_up(admin_client)
    buy(admin_client, rzp, slug, "pay_free1")
    enroll = f"/learn/courses/{slug}/enroll"
    before = admin_client.get(f"/learn/courses/{slug}").json()["access"]["expires_at"]
    # Too early to renew, so nothing changes.
    assert admin_client.post(enroll).json()["access"]["expires_at"] == before

    travel(monkeypatch, days=130)
    assert admin_client.get(f"/learn/courses/{slug}").json()["access"]["active"] is False
    renewed = admin_client.post(enroll).json()["access"]
    assert renewed["active"] is True
    assert admin_client.post(enroll).json()["access"]["expires_at"] == renewed["expires_at"]


def test_joining_again_does_not_renew_a_course_with_a_renewal_price(
    admin_client: TestClient, rzp: FakeRazorpay, monkeypatch
) -> None:
    course = create_course(admin_client, price_inr=499, renewal_price_inr=50)
    sign_up(admin_client)
    buy(admin_client, rzp, course["slug"], "pay_free2")
    travel(monkeypatch, days=130)
    again = admin_client.post(f"/learn/courses/{course['slug']}/enroll")
    assert again.json()["access"]["active"] is False


def test_a_course_with_paying_students_cannot_be_deleted(
    admin_client: TestClient, rzp: FakeRazorpay, monkeypatch
) -> None:
    course = create_course(admin_client, price_inr=499)
    sign_up(admin_client)
    buy(admin_client, rzp, course["slug"], "pay_keep")
    path = f"/admin/courses/{course['id']}"
    refused = admin_client.delete(path)
    assert refused.status_code == 409
    assert "1 student who paid" in refused.json()["detail"]
    assert admin_client.get(f"/learn/courses/{course['slug']}").status_code == 200
    # Once their access has ended, it can go.
    travel(monkeypatch, days=130)
    assert admin_client.delete(path).status_code == 204


def test_a_payment_counts_if_the_course_was_hidden_meanwhile(
    admin_client: TestClient, rzp: FakeRazorpay
) -> None:
    course = create_course(admin_client, price_inr=499)
    slug = course["slug"]
    sign_up(admin_client)
    order = admin_client.post(f"/learn/courses/{slug}/checkout").json()["order_id"]
    hidden = {"title": course["title"], "price_inr": "499", "is_published": "false"}
    assert admin_client.put(f"/admin/courses/{course['id']}", data=hidden).status_code == 200
    rzp.pay(order, "pay_hidden")
    paid = admin_client.post(
        f"/learn/courses/{slug}/payment", json=confirmation(order, "pay_hidden")
    )
    assert paid.status_code == 200, paid.text
    assert paid.json()["access"]["active"] is True


def test_course_access_settings_are_checked(admin_client: TestClient) -> None:
    for bad in ({"access_months": -1}, {"access_months": 999}, {"renewal_price_inr": -5}):
        response = admin_client.post(
            "/admin/courses", data={"title": "X", "price_inr": "100"} | bad
        )
        assert response.status_code == 422


def test_access_given_by_hand_follows_the_same_period(
    admin_client: TestClient, monkeypatch
) -> None:
    course = create_course(admin_client, "Web Basics", price_inr=499)
    sign_up(admin_client)
    students = admin_client.post(
        f"/admin/courses/{course['id']}/students", json={"email": "asha@example.com"}
    ).json()
    first = datetime.fromisoformat(students[0]["expires_at"])
    assert access.add_months(utcnow(), 4) - first < timedelta(minutes=1)
    travel(monkeypatch, 130)
    again = admin_client.post(
        f"/admin/courses/{course['id']}/students", json={"email": "asha@example.com"}
    ).json()
    assert datetime.fromisoformat(again[0]["expires_at"]) > first + timedelta(days=100)


def test_refunding_a_renewal_ends_access_but_keeps_the_student(
    admin_client: TestClient,
    rzp: FakeRazorpay,
    emails: list,
    monkeypatch,
) -> None:
    course = create_course(admin_client, "Web Basics", price_inr=499)
    sign_up(admin_client)
    buy(admin_client, rzp, course["slug"], "pay_1")
    travel(monkeypatch, 125)
    buy(admin_client, rzp, course["slug"], "pay_2")
    renewal = admin_client.get("/admin/payments").json()[0]
    response = admin_client.post(f"/admin/payments/{renewal['id']}/refund", json={})
    assert response.status_code == 200, response.text
    students = admin_client.get(f"/admin/courses/{course['id']}/students").json()
    assert len(students) == 1
    status = admin_client.get(f"/learn/courses/{course['slug']}/status").json()
    assert status["enrolled"] is True and status["access"]["active"] is False


def test_refunding_an_early_renewal_keeps_the_time_bought_before(
    admin_client: TestClient, rzp: FakeRazorpay, emails: list, monkeypatch
) -> None:
    slug, order_id = _early_renewal_order(admin_client, rzp, monkeypatch)
    first_end = _end(admin_client, slug)
    rzp.pay(order_id, "pay_2")
    admin_client.post(f"/learn/courses/{slug}/payment/check")
    renewal = admin_client.get("/admin/payments").json()[0]
    assert renewal["kind"] == "renewal" and _end(admin_client, slug) > first_end
    assert admin_client.post(f"/admin/payments/{renewal['id']}/refund", json={}).status_code == 200
    # Month lengths can move the day by a little, such as 31 August to 28 February and back.
    assert timedelta(0) <= first_end - _end(admin_client, slug) < timedelta(days=4)


# Uploaded videos


def test_uploaded_video_plays_only_for_students_with_access(
    admin_client: TestClient, _private_dir
) -> None:
    course = create_course(admin_client, "Recorded", price_inr=0)
    detail = upload_lesson(admin_client, course["id"], "Lecture one")
    lesson = detail["lessons"][0]
    assert lesson["video_url"] == ""
    assert lesson["video_file"] == {"name": "lecture 1.mp4", "size_bytes": len(MP4)}
    assert lesson["video"]["provider"] == "upload"
    stored = list(_private_dir.rglob("*.mp4"))
    assert len(stored) == 1 and stored[0].read_bytes() == MP4
    assert detail["video_uploads_enabled"] is True

    # Not on the public page, and not under /media.
    public = admin_client.get(f"/courses/{course['slug']}").json()
    assert public["lessons"][0]["video"] is None
    assert admin_client.get(f"/media/videos/{stored[0].name}").status_code == 404
    assert admin_client.get(f"/courses/lessons/{lesson['id']}/video").status_code == 404

    sign_up(admin_client)
    learn = admin_client.post(f"/learn/courses/{course['slug']}/enroll").json()
    link = learn["lessons"][0]["video"]["embed_url"]
    assert link.startswith("/videos/")
    whole = admin_client.get(link)
    assert whole.status_code == 200 and whole.content == MP4
    assert whole.headers["content-type"] == "video/mp4"
    part = admin_client.get(link, headers={"Range": "bytes=0-99"})
    assert part.status_code == 206 and part.content == MP4[:100]

    # Made-up, expired and other kinds of tokens don't play.
    assert admin_client.get("/videos/not-a-token").status_code == 403
    student_token = create_token(lesson["id"], "student", timedelta(hours=1))
    assert admin_client.get(f"/videos/{student_token}").status_code == 403
    expired = create_token(lesson["id"], "video", timedelta(seconds=-5))
    assert admin_client.get(f"/videos/{expired}").status_code == 403


def test_preview_lessons_can_play_their_upload_publicly(admin_client: TestClient) -> None:
    course = create_course(admin_client, "Recorded")
    lesson = upload_lesson(admin_client, course["id"], "Taster", is_preview="true")["lessons"][0]
    public = admin_client.get(f"/courses/{course['slug']}").json()["lessons"][0]
    assert public["video"]["embed_url"] == f"/courses/lessons/{lesson['id']}/video"
    assert admin_client.get(public["video"]["embed_url"]).content == MP4


def test_expired_students_get_no_video_links(
    admin_client: TestClient,
    rzp: FakeRazorpay,
    emails: list,
    monkeypatch,
) -> None:
    course = create_course(admin_client, "Recorded", price_inr=499)
    upload_lesson(admin_client, course["id"], "Lecture one")
    sign_up(admin_client)
    buy(admin_client, rzp, course["slug"], "pay_1")
    assert admin_client.get(f"/learn/courses/{course['slug']}").json()["lessons"][0]["video"]
    travel(monkeypatch, 125)
    assert (
        admin_client.get(f"/learn/courses/{course['slug']}").json()["lessons"][0]["video"] is None
    )


def test_a_video_link_stops_when_access_ends(
    admin_client: TestClient,
    rzp: FakeRazorpay,
    emails: list,
    monkeypatch,
) -> None:
    course = create_course(admin_client, "Recorded", price_inr=499)
    upload_lesson(admin_client, course["id"], "Lecture one")
    sign_up(admin_client)
    buy(admin_client, rzp, course["slug"], "pay_1")
    learn = admin_client.get(f"/learn/courses/{course['slug']}").json()
    link = learn["lessons"][0]["video"]["embed_url"]
    assert admin_client.get(link).status_code == 200

    with monkeypatch.context() as later:
        travel(later, 125)
        assert admin_client.get(link).status_code == 403

    # In a bucket, the link to the file itself never outlasts the access.
    settings = get_settings()
    asked = []
    with monkeypatch.context() as bucket:
        bucket.setattr(settings, "media_storage", "s3")
        bucket.setattr(
            videos.private_videos,
            "signed_bucket_url",
            lambda path, kind, seconds: asked.append(seconds) or "https://bucket.example/a",
        )
        assert admin_client.get(link, follow_redirects=False).status_code == 307
        ends = access.aware(datetime.fromisoformat(learn["access"]["expires_at"]))
        bucket.setattr(videos, "utcnow", lambda: ends - timedelta(minutes=10))
        assert admin_client.get(link, follow_redirects=False).status_code == 307
    assert asked == [7200, 600]

    payment = admin_client.get("/admin/payments").json()[0]
    admin_client.post(f"/admin/payments/{payment['id']}/refund", json={})
    assert admin_client.get(link).status_code == 403


def test_video_files_are_checked_replaced_and_removed(
    admin_client: TestClient, _private_dir
) -> None:
    course = create_course(admin_client, "Recorded")
    not_video = admin_client.post(
        f"/admin/courses/{course['id']}/lessons",
        data={"title": "Bad"},
        files={"video": ("notes.mp4", b"%PDF-1.7 not a video", "video/mp4")},
    )
    assert not_video.status_code == 422
    nothing = admin_client.post(f"/admin/courses/{course['id']}/lessons", data={"title": "Bad"})
    assert nothing.status_code == 422
    assert not list(_private_dir.rglob("*.*"))

    lesson = upload_lesson(admin_client, course["id"], "Lecture")["lessons"][0]
    first = list(_private_dir.rglob("*.mp4"))

    # Saving other changes keeps the file.
    kept = admin_client.put(
        f"/admin/courses/lessons/{lesson['id']}", data={"title": "Lecture 1"}
    ).json()
    assert kept["lessons"][0]["video_file"] is not None

    # A new file replaces the old one.
    webm = b"\x1a\x45\xdf\xa3" + bytes(100)
    replaced = admin_client.put(
        f"/admin/courses/lessons/{lesson['id']}",
        data={"title": "Lecture 1"},
        files={"video": ("take2.webm", webm, "video/webm")},
    ).json()
    assert replaced["lessons"][0]["video_file"]["name"] == "take2.webm"
    assert not first[0].exists()

    # Switching to a link needs the link.
    no_link = admin_client.put(
        f"/admin/courses/lessons/{lesson['id']}",
        data={"title": "Lecture 1", "remove_video": "true"},
    )
    assert no_link.status_code == 422
    to_link = admin_client.put(
        f"/admin/courses/lessons/{lesson['id']}",
        data={
            "title": "Lecture 1",
            "remove_video": "true",
            "video_url": "https://youtu.be/dQw4w9WgXcQ",
        },
    ).json()
    assert to_link["lessons"][0]["video_file"] is None
    assert to_link["lessons"][0]["video"]["provider"] == "youtube"
    assert not list(_private_dir.rglob("*.webm"))

    upload_lesson(admin_client, course["id"], "Another")
    assert admin_client.delete(f"/admin/courses/{course['id']}").status_code == 204
    assert not list(_private_dir.rglob("*.mp4"))


def test_video_size_limit(admin_client: TestClient, monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "max_video_upload_mb", 0)
    course = create_course(admin_client, "Recorded")
    response = admin_client.post(
        f"/admin/courses/{course['id']}/lessons",
        data={"title": "Big"},
        files={"video": ("big.mp4", MP4, "video/mp4")},
    )
    assert response.status_code == 422
    assert "up to 0 MB" in response.json()["detail"]


def test_uploads_need_a_private_bucket_in_production(admin_client: TestClient, monkeypatch) -> None:
    settings = get_settings()
    monkeypatch.setattr(settings, "media_storage", "s3")
    monkeypatch.setattr(settings, "s3_private_bucket", "")
    course = create_course(admin_client, "Recorded")
    response = admin_client.post(
        f"/admin/courses/{course['id']}/lessons",
        data={"title": "Lecture"},
        files={"video": ("a.mp4", MP4, "video/mp4")},
    )
    assert response.status_code == 503
