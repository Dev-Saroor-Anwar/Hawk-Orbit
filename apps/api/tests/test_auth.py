import time

import pytest
from fastapi.testclient import TestClient

from app.services import rate_limit
from tests.conftest import ADMIN_EMAIL, ADMIN_PASSWORD


def test_login_sets_session_and_me_works(client: TestClient) -> None:
    response = client.post("/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert response.status_code == 200
    assert "ho_admin_session" in response.cookies
    assert "httponly" in response.headers["set-cookie"].lower()

    me = client.get("/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == ADMIN_EMAIL


def test_wrong_password_is_rejected(client: TestClient) -> None:
    response = client.post("/auth/login", json={"email": ADMIN_EMAIL, "password": "nope-nope-nope"})
    assert response.status_code == 401


def test_unknown_email_is_rejected(client: TestClient) -> None:
    response = client.post(
        "/auth/login", json={"email": "someone@example.com", "password": ADMIN_PASSWORD}
    )
    assert response.status_code == 401


def test_me_requires_login(client: TestClient) -> None:
    assert client.get("/auth/me").status_code == 401


def test_logout_clears_session(admin_client: TestClient) -> None:
    assert admin_client.post("/auth/logout").status_code == 204
    assert admin_client.get("/auth/me").status_code == 401


def guess(client: TestClient, password: str, email: str = ADMIN_EMAIL, **headers: str) -> int:
    body = {"email": email, "password": password}
    return client.post("/auth/login", json=body, headers=headers).status_code


def test_five_wrong_passwords_block_sign_in(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # A different address each time, and different capitals, make no difference.
    for n in range(5):
        email = ADMIN_EMAIL.upper() if n % 2 else ADMIN_EMAIL
        assert guess(client, f"wrong-{n}", email, **{"X-Forwarded-For": f"10.0.0.{n}"}) == 401
    blocked = client.post("/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"})
    assert blocked.status_code == 429
    assert "15 minutes" in blocked.json()["detail"]
    assert 0 < int(blocked.headers["Retry-After"]) <= 900
    # Even the right password has to wait, so a guesser can't learn it is right.
    assert guess(client, ADMIN_PASSWORD) == 429

    now = time.monotonic()
    monkeypatch.setattr(rate_limit.time, "monotonic", lambda: now + 901)
    assert guess(client, ADMIN_PASSWORD) == 200


def test_signing_in_clears_earlier_mistakes(client: TestClient) -> None:
    for _ in range(3):
        for n in range(4):
            assert guess(client, f"wrong-{n}") == 401
        assert guess(client, ADMIN_PASSWORD) == 200


def test_the_block_does_not_show_which_emails_exist(client: TestClient) -> None:
    codes = [guess(client, "wrong", "nobody@example.com") for _ in range(6)]
    assert codes == [401] * 5 + [429]
    assert guess(client, ADMIN_PASSWORD) == 200


def test_a_block_does_not_sign_out_an_admin(admin_client: TestClient) -> None:
    for _ in range(6):
        guess(admin_client, "wrong")
    assert admin_client.get("/auth/me").status_code == 200
