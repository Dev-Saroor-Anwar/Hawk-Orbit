"""Requests meant to overload the API, or that nobody would send by accident."""

import io
import subprocess
import sys
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.config import API_ROOT, get_settings
from app.constants import ADMIN_LOGIN_EMAIL_MAX_FAILURES, BODY_MAX_BYTES
from app.services import auth as auth_service
from app.services import media
from tests.conftest import ADMIN_EMAIL, ADMIN_PASSWORD
from tests.test_team import make_png

MB = 1024 * 1024


def in_pieces(size: int) -> Iterator[bytes]:
    """A body sent without saying how long it is, as the website passes them on."""
    for _ in range(size // 65536):
        yield b"x" * 65536


@pytest.mark.parametrize("path", ["/auth/login", "/applications", "/payments/razorpay/webhook"])
def test_large_bodies_are_refused(client: TestClient, path: str) -> None:
    assert client.post(path, content=b"x" * (BODY_MAX_BYTES + 1)).status_code == 413
    headers = {"Content-Type": "application/json"}
    assert client.post(path, content=in_pieces(3 * MB), headers=headers).status_code == 413


def test_only_admins_can_send_files(client: TestClient) -> None:
    file = {"photo": ("a.png", b"x" * 2 * MB, "image/png")}
    assert client.post("/admin/team", files=file, data={"name": "A"}).status_code == 413
    client.cookies.set(get_settings().session_cookie_name, "made-up")
    assert client.post("/admin/team", files=file, data={"name": "A"}).status_code == 413
    client.cookies.clear()
    small = {"photo": ("a.png", make_png(), "image/png")}
    assert client.post("/admin/team", files=small, data={"name": "A"}).status_code == 401


def test_admins_can_send_files_up_to_the_limit(admin_client: TestClient) -> None:
    def send(megabytes: int) -> tuple[int, str]:
        file = {"photo": ("a.png", b"x" * megabytes * MB, "image/png")}
        response = admin_client.post("/admin/team", files=file, data={"name": "A"})
        return response.status_code, response.text

    most = get_settings().max_upload_mb
    assert send(most)[0] == 400  # read, and found not to be a photo
    assert send(most + 2)[0] == 413


def test_wrong_input_is_not_repeated(client: TestClient) -> None:
    response = client.post("/auth/login", json={"email": "nope", "password": ["my secret"]})
    assert response.status_code == 422
    assert "my secret" not in response.text
    assert response.json()["detail"][0]["loc"] == ["body", "email"]


def picture(size: tuple[int, int], kind: str) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, (75, 129, 201)).save(buffer, kind)
    return buffer.getvalue()


def test_pictures_with_too_many_pixels_are_refused(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(media, "IMAGE_MAX_PIXELS", 1_000_000)
    monkeypatch.setattr(media, "JPEG_MAX_PIXELS", 4_000_000)
    for size, kind in (((1001, 1000), "PNG"), ((2001, 2000), "JPEG")):
        with pytest.raises(media.HTTPException, match="megapixels"):
            media.read_image(picture(size, kind))
    assert media.read_image(picture((1000, 1000), "PNG")).size == (1000, 1000)
    # A larger JPEG is opened at half its size, which takes a quarter of the memory.
    assert media.read_image(picture((2000, 2000), "JPEG")).size == (1000, 1000)


def test_a_stranger_cannot_lock_an_admin_out(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "trusted_proxy_hops", 1)
    monkeypatch.setattr(auth_service, "verify_password", lambda given, _: given == ADMIN_PASSWORD)

    def sign_in(password: str, address: str) -> int:
        body = {"email": ADMIN_EMAIL, "password": password}
        headers = {"X-Forwarded-For": address}
        return client.post("/auth/login", json=body, headers=headers).status_code

    codes = [sign_in("wrong", "6.6.6.6") for _ in range(20)]
    assert codes == [401] * 5 + [429] * 15
    assert sign_in(ADMIN_PASSWORD, "5.5.5.5") == 200
    # Guessing from many addresses still ends.
    codes = [sign_in("wrong", f"7.7.7.{n // 5}") for n in range(ADMIN_LOGIN_EMAIL_MAX_FAILURES + 1)]
    assert codes == [401] * ADMIN_LOGIN_EMAIL_MAX_FAILURES + [429]


def test_the_api_does_not_describe_itself_in_production() -> None:
    code = (
        "from fastapi.testclient import TestClient; from app.main import app; "
        "c = TestClient(app); "
        "print([c.get(p).status_code for p in ('/docs', '/redoc', '/openapi.json')])"
    )
    settings = {
        "ENVIRONMENT": "production",
        "SECRET_KEY": "a-long-random-value-for-this-test-only",
        "COOKIE_SECURE": "true",
        "SITE_URL": "https://hawkorbit.org",
        "CORS_ORIGINS": '["https://hawkorbit.org"]',
        "DATABASE_URL": "postgresql://hawk:hawk@db.example.com/hawk_orbit",
        "PATH": "",
    }
    run = subprocess.run(
        [sys.executable, "-c", code], cwd=API_ROOT, env=settings, capture_output=True, text=True
    )
    assert run.stdout.strip() == "[404, 404, 404]", run.stderr
