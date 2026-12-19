from fastapi.testclient import TestClient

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
