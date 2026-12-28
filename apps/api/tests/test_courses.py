import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.services.video import parse_video_url

STUDENT = {
    "name": "Asha Verma",
    "email": "asha@example.com",
    "password": "a-long-password",
    "under_18": False,
}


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


def test_a_class_on_one_wifi_can_sign_up_and_sign_in(client: TestClient) -> None:
    for number in range(12):
        email = f"student{number}@example.com"
        sign_up(client, email=email)
        again = {"email": email, "password": STUDENT["password"]}
        assert client.post("/students/login", json=again).status_code == 200


def test_hidden_course_stays_open_to_students_who_joined(admin_client: TestClient) -> None:
    course = create_course(admin_client)
    lesson = add_lesson(admin_client, course["id"], "One")["lessons"][0]
    slug = course["slug"]
    sign_up(admin_client)
    assert admin_client.post(f"/learn/courses/{slug}/enroll").status_code == 200
    hidden = {"title": course["title"], "is_published": "false"}
    assert admin_client.put(f"/admin/courses/{course['id']}", data=hidden).status_code == 200

    assert [c["course"]["slug"] for c in admin_client.get("/learn/courses").json()] == [slug]
    learning = admin_client.get(f"/learn/courses/{slug}").json()
    assert learning["is_published"] is False
    assert learning["lessons"][0]["video"]
    done = admin_client.post(f"/learn/courses/{slug}/lessons/{lesson['id']}/complete")
    assert done.json()["progress"]["certificate"]

    # It stays invisible to visitors and to students who hadn't joined.
    assert admin_client.get(f"/courses/{slug}").status_code == 404
    sign_up(admin_client, email="late@example.com")
    assert admin_client.get(f"/learn/courses/{slug}").status_code == 404
    assert admin_client.get(f"/learn/courses/{slug}/status").status_code == 404
    assert admin_client.post(f"/learn/courses/{slug}/enroll").status_code == 404


def test_a_certificate_uses_the_summary_when_the_course_has_no_outcome(
    admin_client: TestClient,
) -> None:
    course = create_course(admin_client, summary="A first course.")
    lesson = add_lesson(admin_client, course["id"], "One")["lessons"][0]["id"]
    sign_up(admin_client)
    base = f"/learn/courses/{course['slug']}"
    admin_client.post(f"{base}/enroll")
    done = admin_client.post(f"{base}/lessons/{lesson}/complete").json()
    assert done["progress"]["certificate"]["course_outcome"] == "A first course."


def test_finishing_every_lesson_issues_a_certificate(admin_client: TestClient) -> None:
    course = create_course(
        admin_client,
        instructor="R. Khan",
        summary="A first course.",
        outcome="  Email, documents and staying safe online.  ",
    )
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
        "access": None,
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
    assert certificate["course_outcome"] == "Email, documents and staying safe online."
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

    # The text on a certificate stays as it was, and it outlives its course.
    edit = {"title": "Digital Basics", "is_published": "true", "outcome": "Something else."}
    edited = client.put(f"/admin/courses/{course['id']}", data=edit)
    assert edited.status_code == 200 and edited.json()["outcome"] == "Something else."
    kept = client.get(f"/certificates/{certificate['code']}").json()
    assert kept["course_outcome"] == certificate["course_outcome"]
    assert client.delete(f"/admin/courses/{course['id']}").status_code == 204
    assert client.get(f"/certificates/{certificate['code']}").json()["course_slug"] is None


def test_paid_course_cannot_be_joined_for_free(admin_client: TestClient) -> None:
    course = create_course(admin_client, price_inr=499)
    sign_up(admin_client)
    assert admin_client.post(f"/learn/courses/{course['slug']}/enroll").status_code == 402
    # Without Razorpay keys, checkout is unavailable.
    assert admin_client.post(f"/learn/courses/{course['slug']}/checkout").status_code == 503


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


def test_renaming_a_course_keeps_its_address(admin_client: TestClient) -> None:
    def rename(course: dict, title: str, published: str) -> str:
        data = {"title": title, "is_published": published}
        response = admin_client.put(f"/admin/courses/{course['id']}", data=data)
        assert response.status_code == 200, response.text
        return response.json()["slug"]

    draft = create_course(admin_client, "Frist title", is_published="false")
    assert rename(draft, "First title", "false") == "first-title"
    assert rename(draft, "First title", "true") == "first-title"
    assert rename(draft, "Another title", "true") == "first-title"
    # Hidden again, but a student already has the link.
    sign_up(admin_client)
    assert admin_client.post("/learn/courses/first-title/enroll").status_code == 200
    rename(draft, "Another title", "false")
    assert rename(draft, "Third title", "false") == "first-title"
