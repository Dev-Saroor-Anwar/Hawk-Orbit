"""Students under 18, who need a code from a parent's email to finish signing up."""

import re
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.database import utcnow
from app.services import learning as learning_service
from app.services import parent_codes
from tests.test_courses import STUDENT

PARENT = "parent@example.com"
CHILD = STUDENT | {"under_18": True, "parent_email": PARENT}


@pytest.fixture(autouse=True)
def _reset_limits():
    learning_service.reset_rate_limit()
    yield
    learning_service.reset_rate_limit()


@pytest.fixture
def outbox(monkeypatch: pytest.MonkeyPatch) -> list[dict]:
    monkeypatch.setattr(get_settings(), "brevo_api_key", "test-key")
    monkeypatch.setattr(get_settings(), "mail_from", "hello@example.org")
    sent: list[dict] = []

    def fake_send(**kwargs) -> bool:
        sent.append(kwargs)
        return True

    monkeypatch.setattr(parent_codes, "send_email", fake_send)
    monkeypatch.setattr(learning_service, "send_email", fake_send)
    return sent


def start(client: TestClient, **overrides) -> dict:
    response = client.post("/students/signup", json=CHILD | overrides)
    assert response.status_code == 201, response.text
    return response.json()


def code_in(message: dict) -> str:
    return re.search(r"^\d{6}$", message["body"], re.M).group()


def enter(client: TestClient, pending: dict, code: str):
    body = {"token": pending["parent_code_token"], "code": code}
    return client.post("/students/parent-code", json=body)


def wrong(code: str) -> str:
    return f"{(int(code) + 1) % 1000000:06d}"


def login(client: TestClient):
    body = {"email": STUDENT["email"], "password": STUDENT["password"]}
    return client.post("/students/login", json=body)


def test_the_parents_code_opens_the_account(client: TestClient, outbox: list[dict]) -> None:
    pending = start(client)
    assert pending["parent_email"] == PARENT
    assert [m["to"] for m in outbox] == [PARENT]
    assert "Asha Verma" in outbox[0]["body"] and "/privacy-policy" in outbox[0]["body"]
    assert client.get("/students/me").status_code == 401

    # Signing in without the code leads back to it, without a new email.
    again = login(client).json()
    assert again["parent_email"] == PARENT and "email" not in again
    assert client.get("/students/me").status_code == 401 and len(outbox) == 1

    code = code_in(outbox[0])
    assert enter(client, again, wrong(code)).status_code == 400
    done = enter(client, again, f" {code[:3]} {code[3:]} ")
    assert done.status_code == 200 and done.json()["email"] == STUDENT["email"]
    assert client.get("/students/me").status_code == 200

    # Needed once: from now on the password is enough, and the code is spent.
    client.cookies.clear()
    assert login(client).json()["name"] == "Asha Verma"
    assert enter(client, again, code).status_code == 401


def test_the_code_cannot_be_guessed(client: TestClient, outbox: list[dict]) -> None:
    pending = start(client)
    code = code_in(outbox[0])
    assert [enter(client, pending, wrong(code)).status_code for _ in range(5)] == [400] * 5
    assert enter(client, pending, code).status_code == 410

    learning_service._attempts.clear()
    resend = {"token": pending["parent_code_token"], "language": "hi"}
    assert client.post("/students/parent-code/resend", json=resend).status_code == 202
    assert "/hi/privacy-policy" in outbox[1]["body"]
    assert enter(client, pending, code_in(outbox[1])).status_code == 200


@pytest.mark.parametrize("language", ["hi", "ta", "ml", "kn"])
def test_the_email_uses_the_students_language(
    client: TestClient, outbox: list[dict], language: str
) -> None:
    pending = start(client, language=language)
    assert f"/{language}/privacy-policy" in outbox[0]["body"]
    assert enter(client, pending, code_in(outbox[0])).status_code == 200


def test_the_code_expires(client: TestClient, outbox: list[dict], monkeypatch) -> None:
    pending = start(client)
    later = utcnow() + timedelta(minutes=61)
    monkeypatch.setattr(parent_codes, "utcnow", lambda: later)
    assert enter(client, pending, code_in(outbox[0])).status_code == 410


def test_signing_up_again_corrects_the_parents_email(
    client: TestClient, outbox: list[dict]
) -> None:
    first = start(client, parent_email="typo@example.com")
    second = start(client)
    assert [m["to"] for m in outbox] == ["typo@example.com", PARENT]
    assert enter(client, first, code_in(outbox[0])).status_code in (400, 401)
    # Choosing "18 or older" for the same email doesn't get around the parent.
    adult = client.post("/students/signup", json=STUDENT)
    assert adult.status_code == 403
    assert enter(client, second, code_in(outbox[1])).status_code == 200
    # A finished account can't be replaced.
    assert client.post("/students/signup", json=CHILD).status_code == 409


@pytest.mark.parametrize("parent", [None, "", STUDENT["email"].upper()])
def test_a_different_parents_email_is_needed(
    client: TestClient, outbox: list[dict], parent: str | None
) -> None:
    response = client.post("/students/signup", json=CHILD | {"parent_email": parent})
    assert response.status_code == 422 and not outbox


def test_age_must_be_answered(client: TestClient) -> None:
    body = {k: v for k, v in STUDENT.items() if k != "under_18"}
    assert client.post("/students/signup", json=body).status_code == 422


def test_a_parent_cannot_be_flooded(client: TestClient, outbox: list[dict]) -> None:
    codes = [
        client.post("/students/signup", json=CHILD | {"email": f"s{n}@example.com"}).status_code
        for n in range(4)
    ]
    assert codes == [201, 201, 201, 429] and len(outbox) == 3


def test_password_reset_does_not_skip_the_parent(client: TestClient, outbox: list[dict]) -> None:
    start(client)
    client.post("/students/forgot-password", json={"email": STUDENT["email"]})
    assert len(outbox) == 1


def test_unconfirmed_accounts_are_deleted(
    client: TestClient, outbox: list[dict], monkeypatch
) -> None:
    start(client)
    later = utcnow() + timedelta(days=8)
    monkeypatch.setattr(learning_service, "utcnow", lambda: later)
    assert login(client).status_code == 401


def test_without_email_set_up_nothing_is_kept(client: TestClient, monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "brevo_api_key", "")
    monkeypatch.setattr(get_settings(), "smtp_host", "")
    assert client.post("/students/signup", json=CHILD).status_code == 503
    assert login(client).status_code == 401
