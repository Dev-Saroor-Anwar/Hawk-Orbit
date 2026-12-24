"""Simple visit counts for the admin panel: page views and daily visitors."""

import hashlib
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.constants import BOT_MARKERS, INSIGHTS_TOP_PAGES, VISITOR_HASH_LENGTH
from app.models import PageView
from app.schemas.insights import DailyVisits, PageVisits, VisitInsights


def is_bot(user_agent: str) -> bool:
    agent = user_agent.lower()
    return not agent or any(marker in agent for marker in BOT_MARKERS)


def clean_path(path: str) -> str:
    """Keep only the page address: no query string, no fragment, no trailing slash."""
    path = path.split("?", 1)[0].split("#", 1)[0].strip() or "/"
    if not path.startswith("/"):
        path = "/" + path
    return path.rstrip("/") or "/"


def visitor_hash(ip: str, user_agent: str, day: date) -> str:
    """The same visitor gets the same hash all day and a different one the next day."""
    secret = get_settings().secret_key
    raw = f"{day.isoformat()}|{ip}|{user_agent}|{secret}".encode()
    return hashlib.sha256(raw).hexdigest()[:VISITOR_HASH_LENGTH]


async def record_view(session: AsyncSession, path: str, ip: str, user_agent: str) -> bool:
    if is_bot(user_agent):
        return False
    now = datetime.now(UTC)
    session.add(
        PageView(
            path=clean_path(path), visitor=visitor_hash(ip, user_agent, now.date()), viewed_at=now
        )
    )
    await session.commit()
    return True


async def get_insights(session: AsyncSession, days: int) -> VisitInsights:
    today = datetime.now(UTC).date()
    first_day = today - timedelta(days=days - 1)
    since = datetime.combine(first_day, datetime.min.time(), tzinfo=UTC)

    rows = (
        await session.execute(
            select(PageView.viewed_at, PageView.visitor).where(PageView.viewed_at >= since)
        )
    ).all()

    views_by_day = {first_day + timedelta(days=i): 0 for i in range(days)}
    visitors_by_day: dict[date, set[str]] = {day: set() for day in views_by_day}
    for viewed_at, visitor in rows:
        day = (viewed_at if viewed_at.tzinfo else viewed_at.replace(tzinfo=UTC)).date()
        if day in views_by_day:
            views_by_day[day] += 1
            visitors_by_day[day].add(visitor)

    # A visitor's hash changes daily, so visitors over the period add up day by day.
    daily = [
        DailyVisits(day=day, views=views_by_day[day], visitors=len(visitors_by_day[day]))
        for day in views_by_day
    ]

    top = (
        await session.execute(
            select(PageView.path, func.count().label("views"))
            .where(PageView.viewed_at >= since)
            .group_by(PageView.path)
            .order_by(func.count().desc(), PageView.path)
            .limit(INSIGHTS_TOP_PAGES)
        )
    ).all()
    all_time = await session.scalar(select(func.count()).select_from(PageView)) or 0

    return VisitInsights(
        days=days,
        total_views=sum(item.views for item in daily),
        total_visitors=sum(item.visitors for item in daily),
        views_today=daily[-1].views,
        visitors_today=daily[-1].visitors,
        all_time_views=all_time,
        daily=daily,
        top_pages=[PageVisits(path=path, views=views) for path, views in top],
    )
