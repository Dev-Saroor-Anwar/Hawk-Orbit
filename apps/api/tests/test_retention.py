"""Clearing personal data when the privacy policy says it is time."""

from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select, update

from app.database import utcnow
from app.models import AdminActivity, Application, Payment
from app.services.retention import clear_old_data
from tests.test_applications import STUDENT as APPLICATION


def test_applications_go_within_12_months(admin_client: TestClient) -> None:
    for name in ("New", "Old", "Taking part", "Left long ago", "Left lately"):
        assert admin_client.post("/applications", json=APPLICATION | {"name": name}).is_success
    listed = {a["name"]: a for a in admin_client.get("/admin/applications").json()}
    assert listed["New"]["delete_on"] is not None

    def keep(name: str, kept: bool) -> dict:
        address = f"/admin/applications/{listed[name]['id']}"
        return admin_client.patch(address, json={"is_kept": kept}).json()

    assert keep("Taking part", True)["delete_on"] is None
    for name in ("Left long ago", "Left lately"):
        keep(name, True)
        assert keep(name, False)["delete_on"] is not None

    async def scenario() -> dict:
        async with admin_client.runner.sessions() as session:
            long_ago = utcnow() - timedelta(days=364)
            await session.execute(
                update(Application).where(Application.name != "New").values(created_at=long_ago)
            )
            await session.execute(
                update(Application)
                .where(Application.name == "Left long ago")
                .values(ended_at=long_ago)
            )
            session.add(
                AdminActivity(admin_name="A", action="auth.login", detail="", created_at=long_ago)
            )
            for order, status in (("o1", "created"), ("o2", "paid")):
                session.add(
                    Payment(
                        course_title="C",
                        amount_paise=100,
                        razorpay_order_id=order,
                        status=status,
                        created_at=long_ago,
                    )
                )
            await session.commit()
            cleared = await clear_old_data(session)
            assert list(await session.scalars(select(Payment.razorpay_order_id))) == ["o2"]
            return cleared

    cleared = admin_client.portal.call(scenario)
    assert cleared == {"applications": 2, "sign-ups": 0, "unpaid orders": 1, "activity log": 0}
    left = {a["name"] for a in admin_client.get("/admin/applications").json()}
    assert left == {"New", "Taking part", "Left lately"}


def test_searching_applications(admin_client: TestClient) -> None:
    for name in ("Asha", "Binod"):
        admin_client.post("/applications", json=APPLICATION | {"name": name})
    page = admin_client.get("/admin/applications?q=ASH&limit=10")
    assert [a["name"] for a in page.json()] == ["Asha"]
    assert page.headers["X-Total-Count"] == "1"


def test_reading_an_application_is_not_logged(admin_client: TestClient) -> None:
    admin_client.post("/applications", json=APPLICATION)
    [item] = admin_client.get("/admin/applications").json()
    address = f"/admin/applications/{item['id']}"
    assert admin_client.patch(address, json={"is_read": True}).json()["is_read"] is True
    admin_client.patch(address, json={"is_kept": True})
    labels = [entry["label"] for entry in admin_client.get("/admin/activity").json()]
    assert labels == ["Changed an application", "Signed in"]
