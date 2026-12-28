import hashlib
import hmac
import json

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.services import payments as payment_service
from app.services import razorpay
from tests.test_courses import STUDENT, add_lesson, create_course, sign_up


class FakeRazorpay:
    """Stands in for Razorpay's API. Tests set payment states on it."""

    def __init__(self) -> None:
        self.orders: dict[str, dict] = {}
        self.payments: dict[str, dict] = {}
        self.refunds: list[tuple[str, int]] = []
        self.captured: list[str] = []
        self.down = False

    def _check(self) -> None:
        if self.down:
            raise razorpay.RazorpayError("Could not reach Razorpay.")

    def create_order(self, amount_paise: int, receipt: str, notes: dict) -> str:
        self._check()
        order_id = f"order_{len(self.orders) + 1}"
        self.orders[order_id] = {"amount": amount_paise, "receipt": receipt, "notes": notes}
        return order_id

    def pay(self, order_id: str, payment_id: str, state: str = "captured", amount=None, **extra):
        self.payments[payment_id] = {
            "id": payment_id,
            "order_id": order_id,
            "status": state,
            "amount": amount if amount is not None else self.orders[order_id]["amount"],
            "method": "upi",
            **extra,
        }
        return self.payments[payment_id]

    def fetch_payment(self, payment_id: str) -> dict:
        self._check()
        return self.payments[payment_id]

    def order_payments(self, order_id: str) -> list[dict]:
        self._check()
        return [p for p in self.payments.values() if p["order_id"] == order_id]

    def capture_payment(self, payment_id: str, amount_paise: int) -> dict:
        self._check()
        self.captured.append(payment_id)
        self.payments[payment_id]["status"] = "captured"
        return self.payments[payment_id]

    def refund_payment(self, payment_id: str, amount_paise: int, notes: dict) -> dict:
        self._check()
        self.refunds.append((payment_id, amount_paise))
        return {"id": f"rfnd_{len(self.refunds)}", "payment_id": payment_id}


@pytest.fixture
def rzp(monkeypatch: pytest.MonkeyPatch) -> FakeRazorpay:
    settings = get_settings()
    monkeypatch.setattr(settings, "razorpay_key_id", "rzp_test_abcdefgh1234")
    monkeypatch.setattr(settings, "razorpay_key_secret", "test_secret")
    monkeypatch.setattr(settings, "razorpay_webhook_secret", "hook_secret")
    fake = FakeRazorpay()
    for name in (
        "create_order",
        "fetch_payment",
        "order_payments",
        "capture_payment",
        "refund_payment",
    ):
        monkeypatch.setattr(razorpay, name, getattr(fake, name))
    return fake


@pytest.fixture
def emails(monkeypatch: pytest.MonkeyPatch) -> list[dict]:
    sent: list[dict] = []

    def fake_send(**kwargs) -> bool:
        sent.append(kwargs)
        return True

    monkeypatch.setattr(payment_service, "send_email", fake_send)
    return sent


def sign(secret: str, message: str) -> str:
    return hmac.new(secret.encode(), message.encode(), hashlib.sha256).hexdigest()


def confirmation(order_id: str, payment_id: str) -> dict:
    return {
        "razorpay_order_id": order_id,
        "razorpay_payment_id": payment_id,
        "razorpay_signature": sign("test_secret", f"{order_id}|{payment_id}"),
    }


def webhook(client: TestClient, event: str, payload: dict, secret: str = "hook_secret"):
    body = json.dumps({"event": event, "payload": payload})
    return client.post(
        "/payments/razorpay/webhook",
        content=body,
        headers={"X-Razorpay-Signature": sign(secret, body)},
    )


@pytest.fixture
def paid_course(admin_client: TestClient) -> dict:
    course = create_course(admin_client, "Build Your First Website", price_inr=499)
    add_lesson(admin_client, course["id"], "Welcome")
    return course


def test_without_keys_paid_courses_cannot_be_bought(
    admin_client: TestClient, paid_course: dict
) -> None:
    assert admin_client.get(f"/courses/{paid_course['slug']}").json()["payments_enabled"] is False
    assert admin_client.get("/admin/payments/settings").json() == {
        "mode": "off",
        "webhook_configured": False,
        "key_id_hint": None,
    }
    sign_up(admin_client)
    assert admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout").status_code == 503


def test_settings_show_test_mode(admin_client: TestClient, rzp: FakeRazorpay) -> None:
    assert admin_client.get("/admin/payments/settings").json() == {
        "mode": "test",
        "webhook_configured": True,
        "key_id_hint": "rzp_test_…1234",
    }


def test_buying_a_course(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay, emails: list
) -> None:
    slug = paid_course["slug"]
    assert admin_client.post(f"/learn/courses/{slug}/checkout").status_code == 401
    sign_up(admin_client)

    checkout = admin_client.post(f"/learn/courses/{slug}/checkout").json()
    assert checkout["amount_paise"] == 49900
    assert checkout["key_id"] == "rzp_test_abcdefgh1234"
    assert rzp.orders[checkout["order_id"]]["notes"]["site"] == "hawk-orbit"

    # Clicking Buy again reuses the open order instead of making a second one.
    again = admin_client.post(f"/learn/courses/{slug}/checkout").json()
    assert again["order_id"] == checkout["order_id"] and len(rzp.orders) == 1

    rzp.pay(checkout["order_id"], "pay_1")
    forged = confirmation(checkout["order_id"], "pay_1") | {"razorpay_signature": "0" * 64}
    assert admin_client.post(f"/learn/courses/{slug}/payment", json=forged).status_code == 400
    assert admin_client.get(f"/learn/courses/{slug}").status_code == 403

    paid = admin_client.post(
        f"/learn/courses/{slug}/payment", json=confirmation(checkout["order_id"], "pay_1")
    )
    assert paid.status_code == 200, paid.text
    assert paid.json()["progress"]["lesson_count"] == 1
    assert admin_client.post(f"/learn/courses/{slug}/checkout").status_code == 409

    # One receipt, even if the browser reports the payment twice.
    admin_client.post(
        f"/learn/courses/{slug}/payment", json=confirmation(checkout["order_id"], "pay_1")
    )
    assert len(emails) == 1
    assert "HO-R-000001" in emails[0]["subject"]
    assert "Rs. 499.00" in emails[0]["body"]

    receipts = admin_client.get("/learn/payments").json()
    assert receipts[0]["receipt_number"] == "HO-R-000001"
    assert receipts[0]["method"] == "upi" and receipts[0]["course_slug"] == slug
    assert admin_client.get(f"/learn/payments/{receipts[0]['id']}").status_code == 200

    payments = admin_client.get("/admin/payments").json()
    assert payments[0]["status"] == "paid" and payments[0]["amount_inr"] == 499
    summary = admin_client.get("/admin/payments/summary").json()
    assert summary["received_inr"] == 499 and summary["paid_count"] == 1


@pytest.mark.parametrize("language", ["en", "hi", "ta", "ml", "kn"])
def test_receipt_in_the_students_language(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay, emails: list, language: str
) -> None:
    sign_up(admin_client)
    body = {"email": STUDENT["email"], "password": STUDENT["password"], "language": language}
    assert admin_client.post("/students/login", json=body).status_code == 200
    buy(admin_client, paid_course["slug"], rzp)
    receipt = emails[0]
    prefix = "" if language == "en" else f"/{language}"
    assert f"{prefix}/account/receipts/1\n" in receipt["body"]
    assert "HO-R-000001" in receipt["subject"] and "Rs. 499.00" in receipt["body"]
    assert ("Hello" in receipt["body"]) == (language == "en")
    assert "{" not in receipt["body"] + receipt["subject"]


def test_wrong_amount_does_not_enrol(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay
) -> None:
    sign_up(admin_client)
    checkout = admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout").json()
    rzp.pay(checkout["order_id"], "pay_1", amount=100)
    response = admin_client.post(
        f"/learn/courses/{paid_course['slug']}/payment",
        json=confirmation(checkout["order_id"], "pay_1"),
    )
    assert response.status_code == 409
    assert admin_client.get(f"/learn/courses/{paid_course['slug']}").status_code == 403


def test_authorised_payments_are_captured(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay
) -> None:
    sign_up(admin_client)
    checkout = admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout").json()
    rzp.pay(checkout["order_id"], "pay_1", state="authorized")
    response = admin_client.post(
        f"/learn/courses/{paid_course['slug']}/payment",
        json=confirmation(checkout["order_id"], "pay_1"),
    )
    assert response.status_code == 200
    assert rzp.captured == ["pay_1"]


def test_valid_signature_is_enough_when_razorpay_is_unreachable(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay
) -> None:
    sign_up(admin_client)
    checkout = admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout").json()
    rzp.down = True
    response = admin_client.post(
        f"/learn/courses/{paid_course['slug']}/payment",
        json=confirmation(checkout["order_id"], "pay_1"),
    )
    assert response.status_code == 200


def test_payment_found_after_the_tab_closed(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay, emails: list
) -> None:
    slug = paid_course["slug"]
    sign_up(admin_client)
    assert admin_client.post(f"/learn/courses/{slug}/payment/check").json()["status"] == "none"

    checkout = admin_client.post(f"/learn/courses/{slug}/checkout").json()
    assert admin_client.post(f"/learn/courses/{slug}/payment/check").json()["status"] == "pending"

    rzp.pay(checkout["order_id"], "pay_bad", state="failed", error_description="Card declined")
    failed = admin_client.post(f"/learn/courses/{slug}/payment/check").json()
    assert failed == {"enrolled": False, "status": "failed", "failure_reason": "Card declined"}

    rzp.pay(checkout["order_id"], "pay_good")
    found = admin_client.post(f"/learn/courses/{slug}/payment/check").json()
    assert found["enrolled"] is True and found["status"] == "paid"
    assert admin_client.get(f"/learn/courses/{slug}").status_code == 200
    assert len(emails) == 1


def test_webhook(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay, emails: list
) -> None:
    sign_up(admin_client)
    checkout = admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout").json()
    order_id = checkout["order_id"]

    entity = rzp.pay(order_id, "pay_9")
    payload = {"payment": {"entity": entity}}
    bad = admin_client.post(
        "/payments/razorpay/webhook",
        content=json.dumps({"event": "payment.captured", "payload": payload}),
        headers={"X-Razorpay-Signature": "bad"},
    )
    assert bad.status_code == 400

    # Payments for orders this site didn't create, such as another site on the same
    # Razorpay account, are ignored.
    stranger = {"id": "pay_x", "order_id": "order_other", "status": "captured", "amount": 1}
    assert (
        webhook(admin_client, "payment.captured", {"payment": {"entity": stranger}}).status_code
        == 204
    )
    other_refund = {"refund": {"entity": {"id": "rfnd_x", "payment_id": "pay_x"}}}
    assert webhook(admin_client, "refund.processed", other_refund).status_code == 204

    assert webhook(admin_client, "payment.captured", payload).status_code == 204
    assert webhook(admin_client, "order.paid", payload).status_code == 204
    assert admin_client.get(f"/learn/courses/{paid_course['slug']}").status_code == 200
    assert len(emails) == 1

    refund = {
        "refund": {"entity": {"id": "rfnd_1", "payment_id": "pay_9", "notes": []}},
        "payment": {"entity": {**entity, "amount_refunded": 49900}},
    }
    assert webhook(admin_client, "refund.processed", refund).status_code == 204
    assert admin_client.get("/admin/payments").json()[0]["status"] == "refunded"


def test_failed_payment_from_webhook(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay
) -> None:
    sign_up(admin_client)
    checkout = admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout").json()
    entity = rzp.pay(checkout["order_id"], "pay_1", state="failed", error_description="Bank down")
    webhook(admin_client, "payment.failed", {"payment": {"entity": entity}})
    payment = admin_client.get("/admin/payments?status=failed").json()[0]
    assert payment["failure_reason"] == "Bank down"
    # The student can try again on the same order.
    again = admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout").json()
    assert again["order_id"] == checkout["order_id"]


def test_callback_for_in_app_browsers(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay
) -> None:
    slug = paid_course["slug"]
    sign_up(admin_client)
    checkout = admin_client.post(f"/learn/courses/{slug}/checkout").json()
    rzp.pay(checkout["order_id"], "pay_1")

    failed = admin_client.post(
        f"/payments/razorpay/callback?next=/hi/courses/{slug}",
        data={
            "error[description]": "Payment cancelled",
            "error[metadata]": json.dumps({"order_id": checkout["order_id"]}),
        },
        follow_redirects=False,
    )
    assert failed.status_code == 303
    assert failed.headers["location"].endswith(f"/hi/courses/{slug}?payment=failed")

    ok = admin_client.post(
        f"/payments/razorpay/callback?next=/hi/courses/{slug}/learn",
        data=confirmation(checkout["order_id"], "pay_1"),
        follow_redirects=False,
    )
    assert ok.headers["location"] == f"http://localhost:3000/hi/courses/{slug}/learn"
    assert admin_client.get(f"/learn/courses/{slug}").status_code == 200

    sneaky = admin_client.post(
        "/payments/razorpay/callback?next=//evil.example", data={}, follow_redirects=False
    )
    assert sneaky.headers["location"].startswith("http://localhost:3000/account")


def test_refund_from_admin(admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay) -> None:
    slug = paid_course["slug"]
    sign_up(admin_client)
    checkout = admin_client.post(f"/learn/courses/{slug}/checkout").json()
    rzp.pay(checkout["order_id"], "pay_1")
    admin_client.post(
        f"/learn/courses/{slug}/payment", json=confirmation(checkout["order_id"], "pay_1")
    )
    payment = admin_client.get("/admin/payments").json()[0]

    refunded = admin_client.post(f"/admin/payments/{payment['id']}/refund", json={}).json()
    assert refunded["status"] == "refunded" and refunded["refunded_at"]
    assert rzp.refunds == [("pay_1", 49900)]
    assert admin_client.get(f"/learn/courses/{slug}").status_code == 403
    assert admin_client.post(f"/admin/payments/{payment['id']}/refund", json={}).status_code == 409
    summary = admin_client.get("/admin/payments/summary").json()
    assert summary["refunded_inr"] == 499 and summary["received_inr"] == 0


def test_refund_can_keep_access(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay
) -> None:
    slug = paid_course["slug"]
    sign_up(admin_client)
    checkout = admin_client.post(f"/learn/courses/{slug}/checkout").json()
    rzp.pay(checkout["order_id"], "pay_1")
    admin_client.post(
        f"/learn/courses/{slug}/payment", json=confirmation(checkout["order_id"], "pay_1")
    )
    payment_id = admin_client.get("/admin/payments").json()[0]["id"]
    admin_client.post(f"/admin/payments/{payment_id}/refund", json={"remove_access": False})
    assert admin_client.get(f"/learn/courses/{slug}").status_code == 200


def test_filters_and_csv(admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay) -> None:
    sign_up(admin_client)
    admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout")
    assert len(admin_client.get("/admin/payments?status=created").json()) == 1
    assert admin_client.get("/admin/payments?status=paid").json() == []
    assert admin_client.get("/admin/payments?status=nope").status_code == 422
    assert len(admin_client.get("/admin/payments?q=asha").json()) == 1
    assert admin_client.get("/admin/payments?q=nobody").json() == []
    assert len(admin_client.get(f"/admin/payments?course_id={paid_course['id']}").json()) == 1

    export = admin_client.get("/admin/payments/export.csv")
    assert export.headers["content-type"].startswith("text/csv")
    lines = export.text.lstrip("\ufeff").splitlines()
    assert lines[0].startswith("Receipt,Date,Status")
    assert "Build Your First Website" in lines[1] and "499.00" in lines[1]


def test_admin_gives_and_removes_access(admin_client: TestClient, paid_course: dict) -> None:
    missing = admin_client.post(
        f"/admin/courses/{paid_course['id']}/students", json={"email": "who@example.com"}
    )
    assert missing.status_code == 404
    student = sign_up(admin_client)
    students = admin_client.post(
        f"/admin/courses/{paid_course['id']}/students", json={"email": "ASHA@example.com"}
    ).json()
    assert students[0]["email"] == "asha@example.com"
    assert admin_client.get(f"/learn/courses/{paid_course['slug']}").status_code == 200

    remaining = admin_client.delete(
        f"/admin/courses/{paid_course['id']}/students/{student['id']}"
    ).json()
    assert remaining == []
    assert admin_client.get(f"/learn/courses/{paid_course['slug']}").status_code == 403


def test_receipts_are_private(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay
) -> None:
    sign_up(admin_client)
    checkout = admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout").json()
    rzp.pay(checkout["order_id"], "pay_1")
    admin_client.post(
        f"/learn/courses/{paid_course['slug']}/payment",
        json=confirmation(checkout["order_id"], "pay_1"),
    )
    payment_id = admin_client.get("/learn/payments").json()[0]["id"]
    admin_client.post("/students/logout")
    sign_up(admin_client, email="other@example.com")
    assert admin_client.get(f"/learn/payments/{payment_id}").status_code == 404
    assert admin_client.get("/learn/payments").json() == []


def buy(client: TestClient, slug: str, rzp: FakeRazorpay, payment_id: str = "pay_1") -> str:
    """Pay for the course or renewal. Returns the order's id."""
    order_id = client.post(f"/learn/courses/{slug}/checkout").json()["order_id"]
    rzp.pay(order_id, payment_id)
    done = client.post(f"/learn/courses/{slug}/payment", json=confirmation(order_id, payment_id))
    assert done.status_code == 200, done.text
    return order_id


def dashboard_refund(client: TestClient, amount: int, total: int, **refund) -> None:
    payload = {
        "refund": {"entity": {"id": "rfnd_d", "payment_id": "pay_1", "amount": amount, **refund}},
        "payment": {"entity": {"id": "pay_1", "amount": 49900, "amount_refunded": total}},
    }
    assert webhook(client, "refund.processed", payload).status_code == 204


def test_part_of_a_payment_refunded_in_the_dashboard(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay, emails: list
) -> None:
    slug = paid_course["slug"]
    sign_up(admin_client)
    buy(admin_client, slug, rzp)
    for _ in range(2):  # Razorpay can report it twice.
        dashboard_refund(admin_client, 1000, 1000)
    payment = admin_client.get("/admin/payments").json()[0]
    assert (payment["status"], payment["refunded_inr"]) == ("paid", 10)
    summary = admin_client.get("/admin/payments/summary").json()
    assert (summary["received_inr"], summary["refunded_inr"]) == (489, 10)
    assert admin_client.get(f"/learn/courses/{slug}").status_code == 200

    # The rest can still be refunded here.
    rest = admin_client.post(f"/admin/payments/{payment['id']}/refund", json={}).json()
    assert (rest["status"], rest["refunded_inr"]) == ("refunded", 499)
    assert rzp.refunds == [("pay_1", 48900)]
    summary = admin_client.get("/admin/payments/summary").json()
    assert (summary["received_inr"], summary["refunded_inr"]) == (0, 499)


def test_full_refund_in_the_dashboard_ends_access(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay, emails: list
) -> None:
    sign_up(admin_client)
    buy(admin_client, paid_course["slug"], rzp)
    dashboard_refund(admin_client, 49900, 49900, notes=[])
    assert admin_client.get("/admin/payments").json()[0]["status"] == "refunded"
    assert admin_client.get(f"/learn/courses/{paid_course['slug']}").status_code == 403


def test_webhook_respects_the_choice_to_keep_access(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay, emails: list
) -> None:
    # Razorpay's message can arrive before its answer to the admin's request.
    sign_up(admin_client)
    buy(admin_client, paid_course["slug"], rzp)
    dashboard_refund(admin_client, 49900, 49900, notes={"access": "keep"})
    assert admin_client.get("/admin/payments").json()[0]["status"] == "refunded"
    assert admin_client.get(f"/learn/courses/{paid_course['slug']}").status_code == 200


def test_capture_refused_because_the_webhook_did_it_first(
    admin_client: TestClient,
    paid_course: dict,
    rzp: FakeRazorpay,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    slug = paid_course["slug"]
    sign_up(admin_client)
    order_id = admin_client.post(f"/learn/courses/{slug}/checkout").json()["order_id"]
    rzp.pay(order_id, "pay_1", state="authorized")

    def refuse(payment_id: str, amount_paise: int) -> dict:
        rzp.payments[payment_id]["status"] = "captured"
        raise razorpay.RazorpayError("This payment has already been captured", 400)

    monkeypatch.setattr(razorpay, "capture_payment", refuse)
    done = admin_client.post(f"/learn/courses/{slug}/payment", json=confirmation(order_id, "pay_1"))
    assert done.status_code == 200


def test_odd_signatures_are_refused(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay
) -> None:
    slug = paid_course["slug"]
    sign_up(admin_client)
    order_id = admin_client.post(f"/learn/courses/{slug}/checkout").json()["order_id"]
    body = confirmation(order_id, "pay_1") | {"razorpay_signature": "é"}
    assert admin_client.post(f"/learn/courses/{slug}/payment", json=body).status_code == 400
    odd = admin_client.post(
        "/payments/razorpay/webhook", content="{}", headers={"X-Razorpay-Signature": b"\xe9"}
    )
    assert odd.status_code == 400


def test_names_cannot_be_formulas_in_the_csv(
    admin_client: TestClient, paid_course: dict, rzp: FakeRazorpay
) -> None:
    sign_up(admin_client, name='=HYPERLINK("http://evil.example")')
    admin_client.post(f"/learn/courses/{paid_course['slug']}/checkout")
    text = admin_client.get("/admin/payments/export.csv").text
    assert "'=HYPERLINK" in text and ",=HYPERLINK" not in text and ',"=HYPERLINK' not in text
