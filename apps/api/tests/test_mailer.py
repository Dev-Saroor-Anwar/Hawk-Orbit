import httpx
import pytest

from app.config import get_settings
from app.services import mailer


class FakeSMTP:
    sent: list = []

    def __init__(self, host: str, port: int, timeout: int) -> None:
        self.host = host

    def __enter__(self) -> "FakeSMTP":
        return self

    def __exit__(self, *_: object) -> None:
        pass

    def starttls(self) -> None:
        pass

    def login(self, user: str, password: str) -> None:
        pass

    def send_message(self, message: object) -> None:
        FakeSMTP.sent.append(message)


@pytest.fixture
def settings(monkeypatch: pytest.MonkeyPatch):
    settings = get_settings()
    for name, value in {
        "brevo_api_key": "",
        "smtp_host": "",
        "mail_from": "website@hawkorbit.test",
        "applications_email": "team@example.com",
    }.items():
        monkeypatch.setattr(settings, name, value)
    FakeSMTP.sent = []
    monkeypatch.setattr(mailer.smtplib, "SMTP", FakeSMTP)
    return settings


def send() -> bool:
    return mailer.send_email(
        to="team@example.com", subject="Hello", body="Body", reply_to="a@example.com"
    )


def test_nothing_is_sent_without_a_service(settings) -> None:
    assert send() is False
    assert FakeSMTP.sent == []


def test_brevo_is_used_when_its_key_is_set(settings, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "brevo_api_key", "test-key")
    monkeypatch.setattr(settings, "smtp_host", "smtp.example.com")
    calls = []

    def fake_post(url: str, **kwargs) -> httpx.Response:
        calls.append((url, kwargs))
        return httpx.Response(201, json={"messageId": "<1@brevo>"})

    monkeypatch.setattr(mailer.httpx, "post", fake_post)
    assert send() is True

    [(url, kwargs)] = calls
    assert url == "https://api.brevo.com/v3/smtp/email"
    assert kwargs["headers"]["api-key"] == "test-key"
    assert kwargs["json"] == {
        "sender": {"name": "Hawk Orbit website", "email": "website@hawkorbit.test"},
        "to": [{"email": "team@example.com"}],
        "subject": "Hello",
        "textContent": "Body",
        "replyTo": {"email": "a@example.com"},
    }
    assert FakeSMTP.sent == []


@pytest.mark.parametrize(
    "outcome",
    [httpx.Response(401, json={"message": "Key not found"}), httpx.ConnectError("offline")],
)
def test_brevo_failures_return_false(settings, monkeypatch: pytest.MonkeyPatch, outcome) -> None:
    monkeypatch.setattr(settings, "brevo_api_key", "test-key")

    def fake_post(url: str, **kwargs) -> httpx.Response:
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    monkeypatch.setattr(mailer.httpx, "post", fake_post)
    assert send() is False


def test_smtp_is_the_fallback(settings, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "smtp_host", "smtp.example.com")
    assert send() is True

    [message] = FakeSMTP.sent
    assert message["From"] == "Hawk Orbit website <website@hawkorbit.test>"
    assert message["Reply-To"] == "a@example.com"
