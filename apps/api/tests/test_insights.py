from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient

from app.models import PageView
from app.services.insights import clean_path, visitor_hash

BROWSER = {"user-agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/130.0"}
OTHER_BROWSER = {"user-agent": "Mozilla/5.0 (iPhone) Safari/605.1"}


def view(client: TestClient, path: str, headers: dict = BROWSER) -> None:
    assert client.post("/visits", json={"path": path}, headers=headers).status_code == 204


def test_every_load_counts_and_visitors_are_counted_once(admin_client: TestClient) -> None:
    view(admin_client, "/")
    view(admin_client, "/")  # a refresh
    view(admin_client, "/gallery?category=workshops")
    view(admin_client, "/", OTHER_BROWSER)

    insights = admin_client.get("/admin/visits?days=7").json()
    assert insights["views_today"] == 4
    assert insights["visitors_today"] == 2
    assert insights["total_views"] == 4
    assert insights["all_time_views"] == 4
    assert len(insights["daily"]) == 7
    assert insights["top_pages"] == [{"path": "/", "views": 3}, {"path": "/gallery", "views": 1}]


def test_bots_are_not_counted(admin_client: TestClient) -> None:
    view(admin_client, "/", {"user-agent": "Googlebot/2.1 (+http://www.google.com/bot.html)"})
    view(admin_client, "/", {"user-agent": ""})
    assert admin_client.get("/admin/visits").json()["total_views"] == 0


def test_older_views_fall_outside_the_period(admin_client: TestClient) -> None:
    old = datetime.now(UTC) - timedelta(days=10)

    async def add_old_view() -> None:
        from app.dependencies import get_session
        from app.main import app

        override = app.dependency_overrides[get_session]
        async for session in override():
            session.add(PageView(path="/about", visitor="x" * 32, viewed_at=old))
            await session.commit()

    admin_client.portal.call(add_old_view)
    view(admin_client, "/")

    week = admin_client.get("/admin/visits?days=7").json()
    assert week["total_views"] == 1
    assert week["all_time_views"] == 2
    assert admin_client.get("/admin/visits?days=30").json()["total_views"] == 2


def test_paths_are_cleaned() -> None:
    assert clean_path("/gallery/?x=1#top") == "/gallery"
    assert clean_path("") == "/"
    assert clean_path("about") == "/about"


def test_visitor_hash_changes_each_day() -> None:
    today = datetime.now(UTC).date()
    same = visitor_hash("1.2.3.4", "agent", today)
    assert same == visitor_hash("1.2.3.4", "agent", today)
    assert same != visitor_hash("1.2.3.4", "agent", today + timedelta(days=1))
    assert "1.2.3.4" not in same


def test_insights_need_login(client: TestClient) -> None:
    assert client.get("/admin/visits").status_code == 401
