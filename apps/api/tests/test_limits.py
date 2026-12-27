"""Who a request is counted for, and the stricter limits on costly actions."""

import pytest
from fastapi.testclient import TestClient

from app import constants, dependencies
from app.config import get_settings
from app.services import auth as auth_service
from app.services import learning as learning_service
from tests.conftest import ADMIN_EMAIL, ADMIN_PASSWORD
from tests.test_courses import sign_up
from tests.test_payments import FakeRazorpay, paid_course, rzp  # noqa: F401  (fixtures)

SECRET = "shared-with-the-website"


@pytest.fixture
def three_a_minute(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "requests_per_minute", 3)
    monkeypatch.setattr("app.services.rate_limit.time.time", lambda: 1_800_000_000.0)


def answers(client: TestClient, headers: list[dict]) -> list[int]:
    return [client.get("/team", headers=h).status_code for h in headers]


def test_a_made_up_address_does_not_dodge_the_limit(
    client: TestClient, three_a_minute: None
) -> None:
    fakes = [{"X-Forwarded-For": f"9.9.9.{n}"} for n in range(5)]
    assert answers(client, fakes) == [200] * 3 + [429] * 2


def test_the_website_says_who_the_visitor_is(
    client: TestClient, three_a_minute: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "api_proxy_secret", SECRET)

    def visitor(address: str, secret: str = SECRET) -> dict:
        return {"X-Visitor-Address": address, "X-Proxy-Secret": secret}

    assert answers(client, [visitor("1.1.1.1")] * 4) == [200] * 3 + [429]
    assert answers(client, [visitor("2.2.2.2")]) == [200]
    # Without the right secret the address is ignored.
    guesses = [visitor(f"3.3.3.{n}", "wrong") for n in range(4)]
    assert answers(client, guesses) == [200] * 3 + [429]


def test_an_empty_secret_proves_nothing(client: TestClient, three_a_minute: None) -> None:
    guesses = [{"X-Visitor-Address": f"3.3.3.{n}", "X-Proxy-Secret": ""} for n in range(4)]
    assert answers(client, guesses) == [200] * 3 + [429]


def test_only_the_hosts_own_entries_count(
    client: TestClient, three_a_minute: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    """As on Render: the real address, Cloudflare's and an inner one come last."""
    monkeypatch.setattr(get_settings(), "trusted_proxy_hops", 3)

    def through_render(real: str, typed: str) -> dict:
        return {"X-Forwarded-For": f"{typed}, {real}, 172.71.0.1, 10.0.0.1"}

    same = [through_render("81.107.0.110", f"9.9.9.{n}") for n in range(4)]
    assert answers(client, same) == [200] * 3 + [429]
    assert answers(client, [through_render("81.107.0.111", "9.9.9.1")]) == [200]


def test_one_person_is_limited_wherever_they_connect_from(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings = get_settings()
    monkeypatch.setattr(settings, "user_requests_per_minute", 3)
    monkeypatch.setattr(settings, "trusted_proxy_hops", 1)
    monkeypatch.setattr("app.services.rate_limit.time.time", lambda: 1_800_000_000.0)
    sign_up(client)
    places = [{"X-Forwarded-For": f"1.1.1.{n}"} for n in range(4)]
    codes = [client.get("/students/me", headers=place) for place in places]
    assert [c.status_code for c in codes] == [200] * 3 + [429]
    assert int(codes[-1].headers["Retry-After"]) > 0
    # A made-up cookie doesn't count as anyone.
    client.cookies.clear()
    client.cookies.set(settings.student_cookie_name, "made-up")
    assert client.get("/team", headers=places[0]).status_code == 200


def test_checkout_is_limited_per_student(
    admin_client: TestClient,
    paid_course: dict,  # noqa: F811
    rzp: FakeRazorpay,  # noqa: F811
) -> None:
    url = f"/learn/courses/{paid_course['slug']}/checkout"
    sign_up(admin_client)
    codes = [admin_client.post(url) for _ in range(constants.CHECKOUT_LIMIT + 1)]
    assert [c.status_code for c in codes] == [200] * constants.CHECKOUT_LIMIT + [429]
    assert 0 < int(codes[-1].headers["Retry-After"]) <= constants.ACTION_WINDOW_SECONDS
    # A classmate on the same Wi-Fi can still buy.
    sign_up(admin_client, email="classmate@example.com")
    assert admin_client.post(url).status_code == 200


def test_costly_actions_are_limited_per_address_too(
    admin_client: TestClient,
    paid_course: dict,  # noqa: F811
    rzp: FakeRazorpay,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(dependencies, "ACTION_ADDRESS_FACTOR", 0.2)  # 3 for one address
    codes = []
    for number in range(4):
        sign_up(admin_client, email=f"s{number}@example.com")
        codes.append(admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout"))
    assert [c.status_code for c in codes] == [200] * 3 + [429]


def test_exports_are_limited(admin_client: TestClient) -> None:
    codes = [admin_client.get("/admin/payments/export.csv").status_code for _ in range(11)]
    assert codes == [200] * constants.EXPORT_LIMIT + [429]


def test_limits_do_not_answer_before_sign_in(client: TestClient) -> None:
    codes = {client.get("/admin/payments/export.csv").status_code for _ in range(12)}
    assert codes == {401}


def test_one_address_cannot_try_many_admin_emails(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(auth_service, "ADMIN_LOGIN_ADDRESS_LIMIT", 3)
    codes = [
        client.post("/auth/login", json={"email": f"a{n}@example.com", "password": "nope"})
        for n in range(4)
    ]
    assert [c.status_code for c in codes] == [401] * 3 + [429]
    assert int(codes[-1].headers["Retry-After"]) > 0
    elsewhere = {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
    monkeypatch.setattr(get_settings(), "trusted_proxy_hops", 1)
    signed_in = client.post("/auth/login", json=elsewhere, headers={"X-Forwarded-For": "5.5.5.5"})
    assert signed_in.status_code == 200


def test_one_account_is_protected_against_guesses_from_many_places(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(learning_service, "STUDENT_SIGN_IN_EMAIL_LIMIT", 3)
    monkeypatch.setattr(get_settings(), "trusted_proxy_hops", 1)
    body = {"email": "x@example.com", "password": "nope"}
    codes = [
        client.post("/students/login", json=body, headers={"X-Forwarded-For": f"1.1.1.{n}"})
        for n in range(4)
    ]
    assert [c.status_code for c in codes] == [401] * 3 + [429]
