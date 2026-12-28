"""The students pages of the admin panel, and payments that outlive an account."""

from fastapi.testclient import TestClient

from tests.test_courses import STUDENT, add_lesson, create_course, sign_up
from tests.test_payments import (  # noqa: F401
    FakeRazorpay,
    confirmation,
    emails,
    paid_course,
    rzp,
    webhook,
)


def buy(client: TestClient, rzp: FakeRazorpay, slug: str, payment_id: str) -> None:  # noqa: F811
    order_id = client.post(f"/learn/courses/{slug}/checkout").json()["order_id"]
    rzp.pay(order_id, payment_id)
    paid = client.post(f"/learn/courses/{slug}/payment", json=confirmation(order_id, payment_id))
    assert paid.status_code == 200, paid.text


def test_listing_and_searching(admin_client: TestClient) -> None:
    ids = {}
    for name in ("Asha Rao", "Binod Kumar", "Chitra Das"):
        email = f"{name.split()[0].lower()}@example.com"
        ids[name] = sign_up(admin_client, name=name, email=email)["id"]
    admin_client.post(f"/admin/students/{ids['Binod Kumar']}/block")

    def names(query: str = "") -> list[str]:
        return [s["name"] for s in admin_client.get(f"/admin/students{query}").json()]

    assert names() == ["Chitra Das", "Binod Kumar", "Asha Rao"]
    assert names("?q=RAO") == ["Asha Rao"]
    assert names("?q=binod@") == ["Binod Kumar"]
    assert names("?q=%25") == []
    assert names("?status=blocked") == ["Binod Kumar"]
    assert names("?status=active") == ["Chitra Das", "Asha Rao"]
    assert names("?status=waiting") == []
    page = admin_client.get("/admin/students?limit=2&offset=2")
    assert (page.headers["X-Total-Count"], len(page.json())) == ("3", 1)


def test_blocking(admin_client: TestClient) -> None:
    student = sign_up(admin_client)
    blocked = admin_client.post(f"/admin/students/{student['id']}/block").json()
    assert blocked["status"] == "blocked"
    assert admin_client.get("/students/me").status_code == 401
    body = {"email": STUDENT["email"], "password": STUDENT["password"]}
    assert admin_client.post("/students/login", json=body).status_code == 401
    admin_client.post(f"/admin/students/{student['id']}/unblock")
    assert admin_client.post("/students/login", json=body).status_code == 200


def test_correcting_a_name_on_certificates(admin_client: TestClient) -> None:
    course = create_course(admin_client)
    lesson = add_lesson(admin_client, course["id"], "Welcome")["lessons"][0]
    student = sign_up(admin_client, name="Asah")
    slug = course["slug"]
    admin_client.post(f"/learn/courses/{slug}/enroll")
    admin_client.post(f"/learn/courses/{slug}/lessons/{lesson['id']}/complete")
    address = f"/admin/students/{student['id']}"

    body = {"name": "Asha", "email": "Asha@Example.com"}
    detail = admin_client.patch(address, json=body).json()
    assert (detail["name"], detail["email"]) == ("Asha", "asha@example.com")
    assert detail["certificates"][0]["student_name"] == "Asah"
    detail = admin_client.patch(address, json=body | {"correct_certificates": True}).json()
    assert detail["certificates"][0]["student_name"] == "Asha"
    assert detail["courses"][0]["lessons_done"] == 1

    sign_up(admin_client, email="other@example.com")
    taken = admin_client.patch(address, json=body | {"email": "OTHER@example.com"})
    assert taken.status_code == 409
    assert admin_client.patch("/admin/students/999", json=body).status_code == 404


def test_payments_stay_after_the_account_is_deleted(
    admin_client: TestClient,
    paid_course: dict,  # noqa: F811
    rzp: FakeRazorpay,  # noqa: F811
    emails: list,  # noqa: F811
) -> None:
    student = sign_up(admin_client)
    buy(admin_client, rzp, paid_course["slug"], "pay_1")
    before = admin_client.get("/admin/payments/summary").json()
    assert admin_client.get(f"/admin/students/{student['id']}").json()["payments"][0]["id"]
    assert admin_client.delete(f"/admin/students/{student['id']}").status_code == 204
    assert admin_client.get(f"/admin/students/{student['id']}").status_code == 404
    assert admin_client.delete(f"/admin/students/{student['id']}").status_code == 404

    assert admin_client.get("/admin/payments/summary").json() == before
    page = admin_client.get("/admin/payments?limit=10&q=" + STUDENT["email"])
    assert page.headers["X-Total-Count"] == "1"
    [payment] = page.json()
    assert (payment["student_name"], payment["student_id"]) == (STUDENT["name"], None)
    assert payment["paid_without_account"] is False
    assert STUDENT["email"] in admin_client.get("/admin/payments/export.csv").text
    # Someone new with the same address doesn't see the old receipt.
    sign_up(admin_client)
    assert admin_client.get("/learn/payments").json() == []
    # It can still be refunded.
    refund = admin_client.post(f"/admin/payments/{payment['id']}/refund", json={})
    assert refund.json()["status"] == "refunded"


def test_money_that_arrives_after_the_account_is_gone(
    admin_client: TestClient,
    paid_course: dict,  # noqa: F811
    rzp: FakeRazorpay,  # noqa: F811
    emails: list,  # noqa: F811
) -> None:
    sign_up(admin_client)
    slug = paid_course["slug"]
    order_id = admin_client.post(f"/learn/courses/{slug}/checkout").json()["order_id"]
    admin_client.post("/students/me/delete", json={"password": STUDENT["password"]})
    entity = rzp.pay(order_id, "pay_late")
    hook = webhook(admin_client, "payment.captured", {"payment": {"entity": entity}})
    assert hook.status_code == 204
    [payment] = admin_client.get("/admin/payments").json()
    assert (payment["status"], payment["paid_without_account"]) == ("paid", True)
    people = admin_client.get("/admin/overview").json()["people"]
    assert people["payments_without_account"] == 1
    admin_client.post(f"/admin/payments/{payment['id']}/refund", json={})
    people = admin_client.get("/admin/overview").json()["people"]
    assert people["payments_without_account"] == 0
