"""What students change on their own account, and deleting it."""

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from tests.conftest import ADMIN_EMAIL, ADMIN_PASSWORD
from tests.test_courses import STUDENT, add_lesson, create_course, sign_up

PASSWORD = STUDENT["password"]


@pytest.fixture
def mail(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "brevo_api_key", "test-key")
    monkeypatch.setattr(get_settings(), "mail_from", "hello@example.com")


def token_in(email: dict) -> str:
    return email["body"].split("/account/confirm-email#")[1].split()[0]


def sign_in(client: TestClient, email: str, password: str = PASSWORD) -> int:
    body = {"email": email, "password": password}
    return client.post("/students/login", json=body).status_code


def test_name(client: TestClient) -> None:
    sign_up(client)
    assert client.patch("/students/me", json={"name": "  New Name "}).json()["name"] == "New Name"
    assert client.get("/students/me").json()["name"] == "New Name"
    assert client.patch("/students/me", json={"name": "  "}).status_code == 422
    client.post("/students/logout")
    assert client.patch("/students/me", json={"name": "Other"}).status_code == 401


def test_password(client: TestClient) -> None:
    sign_up(client)
    old_cookie = client.cookies["ho_student_session"]
    change = {"current_password": "wrong-password", "new_password": "another-password-1"}
    assert client.post("/students/me/password", json=change).status_code == 400
    change["current_password"] = PASSWORD
    assert client.post("/students/me/password", json=change | {"new_password": "short"}).is_error
    assert client.post("/students/me/password", json=change).status_code == 204
    # Still signed in here, and signed out everywhere else.
    assert client.get("/students/me").status_code == 200
    client.cookies.clear()
    client.cookies.set("ho_student_session", old_cookie)
    assert client.get("/students/me").status_code == 401
    assert sign_in(client, STUDENT["email"]) == 401
    assert sign_in(client, STUDENT["email"], "another-password-1") == 200


def test_guessing_the_password_is_limited(client: TestClient) -> None:
    sign_up(client)
    change = {"current_password": "wrong-password", "new_password": "another-password-1"}
    codes = {client.post("/students/me/password", json=change).status_code for _ in range(12)}
    assert codes == {400, 429}


def test_confirming_the_email_at_sign_up(client: TestClient, mail: None) -> None:
    student = sign_up(client, language="hi")
    assert student["confirm_email"] is True
    [email] = client.outbox
    assert email["to"] == STUDENT["email"]
    assert "/hi/account/confirm-email#" in email["body"]
    # On another device, without being signed in. Opening it twice does no harm.
    client.cookies.clear()
    for _ in range(2):
        answer = client.post("/students/confirm-email", json={"token": token_in(email)})
        assert answer.json() == {"email": STUDENT["email"]}
    sign_in(client, STUDENT["email"])
    assert client.get("/students/me").json()["confirm_email"] is False


def test_nothing_to_confirm_without_email(client: TestClient) -> None:
    assert sign_up(client)["confirm_email"] is False
    assert client.outbox == []
    body = {"email": "new@example.com", "password": PASSWORD}
    assert client.post("/students/me/email", json=body).status_code == 503


def test_email_changes_once_the_link_is_opened(client: TestClient, mail: None) -> None:
    sign_up(client)
    client.outbox.clear()
    body = {"email": "New@Example.com", "password": "wrong-password", "language": "ta"}
    assert client.post("/students/me/email", json=body).status_code == 400
    assert client.post("/students/me/email", json=body | {"password": PASSWORD}).status_code == 202
    [link] = client.outbox
    assert link["to"] == "new@example.com"
    assert client.get("/students/me").json()["email"] == STUDENT["email"]

    token = token_in(link)
    assert client.post("/students/confirm-email", json={"token": token + "x"}).status_code == 400
    assert client.post("/students/confirm-email", json={"token": token}).status_code == 200
    me = client.get("/students/me").json()
    assert (me["email"], me["confirm_email"]) == ("new@example.com", False)
    # The old address hears about it.
    assert client.outbox[1]["to"] == STUDENT["email"]
    assert sign_in(client, STUDENT["email"]) == 401
    assert sign_in(client, "new@example.com") == 200


def test_a_link_stops_working_when_the_password_changes(client: TestClient, mail: None) -> None:
    sign_up(client)
    client.outbox.clear()
    client.post("/students/me/email", json={"email": "new@example.com", "password": PASSWORD})
    change = {"current_password": PASSWORD, "new_password": "another-password-1"}
    client.post("/students/me/password", json=change)
    token = token_in(client.outbox[0])
    assert client.post("/students/confirm-email", json={"token": token}).status_code == 400


def test_email_of_someone_else(client: TestClient, mail: None) -> None:
    sign_up(client, email="first@example.com")
    sign_up(client)
    client.outbox.clear()
    body = {"email": "FIRST@example.com", "password": PASSWORD}
    assert client.post("/students/me/email", json=body).status_code == 409
    # Taken between asking and opening the link.
    client.post("/students/me/email", json={"email": "late@example.com", "password": PASSWORD})
    token = token_in(client.outbox[0])
    sign_up(client, email="late@example.com")
    assert client.post("/students/confirm-email", json={"token": token}).status_code == 409


def test_few_confirmation_emails(client: TestClient, mail: None) -> None:
    sign_up(client)
    codes = [client.post("/students/me/confirm-email", json={}).status_code for _ in range(4)]
    assert codes == [202, 202, 202, 429]


def test_a_session_token_is_no_confirmation(client: TestClient) -> None:
    sign_up(client)
    token = client.cookies["ho_student_session"]
    assert client.post("/students/confirm-email", json={"token": token}).status_code == 400


def test_deleting_the_account(client: TestClient, mail: None) -> None:
    client.post("/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    course = create_course(client)
    lesson = add_lesson(client, course["id"], "Welcome")["lessons"][0]
    sign_up(client)
    slug = course["slug"]
    client.post(f"/learn/courses/{slug}/enroll")
    done = client.post(f"/learn/courses/{slug}/lessons/{lesson['id']}/complete").json()
    code = done["progress"]["certificate"]["code"]
    assert client.get(f"/certificates/{code}").status_code == 200

    assert client.post("/students/me/delete", json={"password": "wrong-one"}).status_code == 400
    assert client.post("/students/me/delete", json={"password": PASSWORD}).status_code == 204
    assert client.outbox[-1]["to"] == STUDENT["email"]
    assert "deleted" in client.outbox[-1]["subject"]
    assert client.get("/students/me").status_code == 401
    assert sign_in(client, STUDENT["email"]) == 401
    assert client.get(f"/certificates/{code}").status_code == 404
    assert client.get(f"/admin/courses/{course['id']}/students").json() == []
    # The address is free again, for a fresh start.
    assert sign_up(client)["email"] == STUDENT["email"]
    assert client.get("/learn/courses").json() == []
