from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.services import applications as application_service
from app.services import mailer

STUDENT = {
    "kind": "student",
    "name": "  Ayesha Khan ",
    "email": "ayesha@example.com",
    "phone": "+91 98765 43210",
    "answers": {"Age": "19", "What would you like to learn?": "Design", "Empty": "  "},
    "message": "I would love to join.",
}


@pytest.fixture(autouse=True)
def fresh_rate_limit() -> Iterator[None]:
    application_service.reset_rate_limit()
    yield
    application_service.reset_rate_limit()


@pytest.fixture
def sent_emails(monkeypatch: pytest.MonkeyPatch) -> list[dict]:
    """Turn email on and record what would be sent."""
    settings = get_settings()
    monkeypatch.setattr(settings, "smtp_host", "smtp.example.com")
    monkeypatch.setattr(settings, "applications_email", "team@example.com")
    sent: list[dict] = []

    def fake_send(**kwargs: str) -> bool:
        sent.append(kwargs)
        return True

    monkeypatch.setattr(mailer.smtplib, "SMTP", None)  # never touch a real server
    monkeypatch.setattr(application_service, "send_email", fake_send)
    return sent


def test_application_is_saved_and_cleaned(admin_client: TestClient) -> None:
    assert admin_client.post("/applications", json=STUDENT).status_code == 201

    [saved] = admin_client.get("/admin/applications").json()
    assert saved["kind"] == "student"
    assert saved["kind_label"] == "Student"
    assert saved["name"] == "Ayesha Khan"
    assert saved["answers"] == {"Age": "19", "What would you like to learn?": "Design"}
    assert saved["is_read"] is False
    assert saved["emailed"] is False


def test_application_is_emailed_to_the_team(admin_client: TestClient, sent_emails: list) -> None:
    assert admin_client.post("/applications", json=STUDENT).status_code == 201

    [email] = sent_emails
    assert email["to"] == "team@example.com"
    assert email["reply_to"] == "ayesha@example.com"
    assert email["subject"] == "New student application: Ayesha Khan"
    assert "What would you like to learn?: Design" in email["body"]
    assert "I would love to join." in email["body"]
    assert admin_client.get("/admin/applications").json()[0]["emailed"] is True


def test_failed_email_still_saves(
    admin_client: TestClient, sent_emails: list, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(application_service, "send_email", lambda **_: False)
    assert admin_client.post("/applications", json=STUDENT).status_code == 201
    assert admin_client.get("/admin/applications").json()[0]["emailed"] is False


@pytest.mark.parametrize(
    "change",
    [{"kind": "astronaut"}, {"name": "   "}, {"email": "not-an-email"}, {"message": "x" * 3001}],
)
def test_invalid_applications_are_rejected(client: TestClient, change: dict) -> None:
    assert client.post("/applications", json=STUDENT | change).status_code == 422


def test_hidden_field_drops_bot_submissions(admin_client: TestClient) -> None:
    response = admin_client.post("/applications", json=STUDENT | {"website": "spam.example"})
    assert response.status_code == 201
    assert admin_client.get("/admin/applications").json() == []


def test_too_many_applications_are_slowed_down(client: TestClient) -> None:
    for _ in range(5):
        assert client.post("/applications", json=STUDENT).status_code == 201
    assert client.post("/applications", json=STUDENT).status_code == 429
    # A classmate on the same Wi-Fi can still apply.
    classmate = STUDENT | {"email": "classmate@example.com"}
    assert client.post("/applications", json=classmate).status_code == 201


def test_admin_can_filter_mark_read_and_delete(admin_client: TestClient) -> None:
    admin_client.post("/applications", json=STUDENT)
    admin_client.post("/applications", json=STUDENT | {"kind": "partner", "name": "Acme School"})

    partners = admin_client.get("/admin/applications?kind=partner").json()
    assert [item["name"] for item in partners] == ["Acme School"]

    item_id = partners[0]["id"]
    updated = admin_client.patch(f"/admin/applications/{item_id}", json={"is_read": True})
    assert updated.json()["is_read"] is True

    assert admin_client.delete(f"/admin/applications/{item_id}").status_code == 204
    assert len(admin_client.get("/admin/applications").json()) == 1
    assert admin_client.delete(f"/admin/applications/{item_id}").status_code == 404


def test_admin_routes_require_login(client: TestClient) -> None:
    assert client.get("/admin/applications").status_code == 401
    assert client.patch("/admin/applications/1", json={"is_read": True}).status_code == 401
    assert client.delete("/admin/applications/1").status_code == 401


CONTACT = {
    "kind": "contact",
    "name": "Meera",
    "email": "meera@example.com",
    "answers": {"Topic": "Partnership"},
    "message": "Our college would like to host a session.",
}


def test_contact_message_is_saved_and_emailed(admin_client: TestClient, sent_emails: list) -> None:
    assert admin_client.post("/applications", json=CONTACT).status_code == 201

    [email] = sent_emails
    assert email["subject"] == "New message from Meera: Partnership"
    assert "contact page" in email["body"]
    assert "Our college would like to host a session." in email["body"]

    [saved] = admin_client.get("/admin/applications?kind=contact").json()
    assert saved["kind_label"] == "Contact message"


def test_contact_message_needs_a_message(client: TestClient) -> None:
    assert client.post("/applications", json=CONTACT | {"message": "  "}).status_code == 422
