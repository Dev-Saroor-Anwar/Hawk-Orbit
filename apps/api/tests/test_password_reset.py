"""Students choosing a new password from an emailed link."""

from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.services import auth
from app.services import learning as learning_service
from tests.test_courses import STUDENT, sign_up

NEW_PASSWORD = "a-brand-new-password"


@pytest.fixture(autouse=True)
def _reset_limits():
    learning_service.reset_rate_limit()
    yield
    learning_service.reset_rate_limit()


@pytest.fixture
def outbox(monkeypatch: pytest.MonkeyPatch) -> list[dict]:
    settings = get_settings()
    monkeypatch.setattr(settings, "brevo_api_key", "test-key")
    monkeypatch.setattr(settings, "mail_from", "hello@example.org")
    monkeypatch.setattr(settings, "site_url", "https://example.org/")
    sent: list[dict] = []

    def fake_send(**kwargs) -> bool:
        sent.append(kwargs)
        return True

    monkeypatch.setattr(learning_service, "send_email", fake_send)
    return sent


def ask(client: TestClient, email: str = STUDENT["email"], **extra):
    return client.post("/students/forgot-password", json={"email": email} | extra)


def token_in(message: dict) -> str:
    return message["body"].split("/account/reset-password#")[1].split()[0]


def reset(client: TestClient, token: str, password: str = NEW_PASSWORD):
    return client.post("/students/reset-password", json={"token": token, "password": password})


def login(client: TestClient, password: str) -> int:
    body = {"email": STUDENT["email"], "password": password}
    return client.post("/students/login", json=body).status_code


def test_reset_from_the_emailed_link(client: TestClient, outbox: list[dict]) -> None:
    sign_up(client)
    client.post("/students/logout")
    assert ask(client, STUDENT["email"].upper()).status_code == 202
    assert outbox[0]["to"] == STUDENT["email"]
    assert "https://example.org/account/reset-password#" in outbox[0]["body"]

    token = token_in(outbox[0])
    assert reset(client, token, "short").status_code == 422
    done = reset(client, token)
    assert done.status_code == 200 and done.json()["email"] == STUDENT["email"]
    assert client.get("/students/me").status_code == 200  # signed in straight away
    assert login(client, STUDENT["password"]) == 401
    assert login(client, NEW_PASSWORD) == 200

    # The link works once.
    assert reset(client, token, "yet-another-password").status_code == 400
    assert login(client, NEW_PASSWORD) == 200


@pytest.mark.parametrize(
    ("language", "word"), [("hi", "पासवर्ड"), ("ta", "கடவுச்சொல்"), ("ml", "പാസ്‌വേഡ്"), ("kn", "ಪಾಸ್‌ವರ್ಡ್")]
)
def test_email_and_link_use_the_students_language(
    client: TestClient, outbox: list[dict], language: str, word: str
) -> None:
    sign_up(client)
    ask(client, language=language)
    assert f"https://example.org/{language}/account/reset-password#" in outbox[0]["body"]
    assert word in outbox[0]["subject"]


def test_unknown_emails_get_the_same_answer(client: TestClient, outbox: list[dict]) -> None:
    sign_up(client)
    known, unknown = ask(client), ask(client, "nobody@example.com")
    assert (known.status_code, known.content) == (unknown.status_code, unknown.content)
    assert len(outbox) == 1


def test_reset_signs_out_other_devices(client: TestClient, outbox: list[dict]) -> None:
    sign_up(client)
    cookie = get_settings().student_cookie_name
    stolen = client.cookies[cookie]
    ask(client)
    assert reset(client, token_in(outbox[0])).status_code == 200
    client.cookies.clear()
    client.cookies.set(cookie, stolen)
    assert client.get("/students/me").status_code == 401


def test_expired_and_wrong_tokens_are_refused(client: TestClient, outbox: list[dict]) -> None:
    student = sign_up(client)
    sign_in_token = client.cookies[get_settings().student_cookie_name]
    ask(client)
    unstamped = auth.create_token(student["id"], "password-reset", timedelta(hours=1))
    expired = auth.create_token(student["id"], "password-reset", timedelta(seconds=-1), "x")
    for token in ("nonsense", sign_in_token, unstamped, expired, token_in(outbox[0])[:-3]):
        assert reset(client, token).status_code == 400
    # A reset link is not a sign-in either.
    client.cookies.clear()
    client.cookies.set(get_settings().student_cookie_name, token_in(outbox[0]))
    assert client.get("/students/me").status_code == 401


def test_an_inbox_cannot_be_flooded(client: TestClient, outbox: list[dict]) -> None:
    sign_up(client)
    assert [ask(client).status_code for _ in range(5)] == [202] * 5
    assert len(outbox) == 3
    # And one visitor can't keep asking.
    codes = [ask(client, f"s{n}@example.com").status_code for n in range(6)]
    assert codes[-1] == 429


def test_without_email_set_up_students_are_told(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "brevo_api_key", "")
    monkeypatch.setattr(get_settings(), "smtp_host", "")
    assert ask(client).status_code == 503
