# ruff: noqa: F811  (pytest fixtures imported from test_payments)
import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.services import monitor
from tests.test_courses import sign_up
from tests.test_payments import FakeRazorpay, emails, paid_course, rzp  # noqa: F401 (fixtures)

TOKEN = "monitor-token-for-tests"


@pytest.fixture
def token(monkeypatch: pytest.MonkeyPatch) -> str:
    monkeypatch.setattr(get_settings(), "monitor_token", TOKEN)
    # Orders in tests are seconds old; the real check leaves them half an hour.
    monkeypatch.setattr(monitor, "ORDER_SETTLE_MINUTES", -1)
    return TOKEN


def check(client: TestClient, token: str | None = TOKEN):
    headers = {"Authorization": f"Bearer {token}"} if token is not None else {}
    return client.post("/internal/check", headers=headers)


def test_the_check_is_off_without_a_token(client: TestClient) -> None:
    assert check(client).status_code == 404


def test_a_wrong_token_gets_nothing(client: TestClient, token: str) -> None:
    assert check(client, "wrong").status_code == 404
    assert check(client, None).status_code == 404
    assert check(client, TOKEN + "x").status_code == 404


def test_a_quiet_site(client: TestClient, token: str) -> None:
    response = check(client)
    assert response.status_code == 200
    assert response.json() == {"payments_checked": 0, "payments_fixed": 0, "failed_jobs": 0}


def test_a_missed_payment_is_recorded(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay, emails: list, token: str
) -> None:
    slug = paid_course["slug"]
    sign_up(admin_client)
    checkout = admin_client.post(f"/learn/courses/{slug}/checkout").json()
    # Razorpay took the money, but neither the browser nor the webhook told the site.
    rzp.pay(checkout["order_id"], "pay_missed")

    assert check(admin_client).json() == {
        "payments_checked": 1,
        "payments_fixed": 1,
        "failed_jobs": 0,
    }
    assert admin_client.get(f"/learn/courses/{slug}").status_code == 200
    assert len(emails) == 1  # the receipt
    # Once recorded, it isn't counted again.
    assert check(admin_client).json()["payments_checked"] == 0


def test_unpaid_and_young_orders_are_left_alone(
    admin_client: TestClient,
    paid_course: dict,
    rzp: FakeRazorpay,
    token: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sign_up(admin_client)
    admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout")
    assert check(admin_client).json()["payments_fixed"] == 0
    monkeypatch.setattr(monitor, "ORDER_SETTLE_MINUTES", 30)
    assert check(admin_client).json()["payments_checked"] == 0


def test_razorpay_being_down_is_not_an_error(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay, token: str
) -> None:
    sign_up(admin_client)
    admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout")
    rzp.down = True
    assert check(admin_client).json()["payments_fixed"] == 0
