"""Simple visit counts for the admin panel: page views and daily visitors."""

import hashlib
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import Date, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.sql.functions import GenericFunction

from app.config import get_settings
from app.constants import BOT_MARKERS, INSIGHTS_TOP_PAGES, VISITOR_HASH_LENGTH
from app.models import PageView
from app.schemas.insights import DailyVisits, PageVisits, VisitInsights


class utc_day(GenericFunction):  # noqa: N801  (named like the SQL function it stands for)
    """The UTC date of a moment, so the database can count per day."""

    type = Date()
    inherit_cache = True


@compiles(utc_day)
def _utc_day(element, compiler, **kw) -> str:
    return f"CAST(timezone('UTC', {compiler.process(element.clauses, **kw)}) AS DATE)"


@compiles(utc_day, "sqlite")
def _utc_day_sqlite(element, compiler, **kw) -> str:
    # SQLite, used by the tests, stores moments in UTC already.
    return f"date({compiler.process(element.clauses, **kw)})"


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

    # Views per visitor and day first, then per day: much faster than COUNT(DISTINCT).
    per_visitor = (
        select(
            utc_day(PageView.viewed_at).label("day"), PageView.visitor, func.count().label("views")
        )
        .where(PageView.viewed_at >= since)
        .group_by("day", PageView.visitor)
        .subquery()
    )
    rows = await session.execute(
        select(per_visitor.c.day, func.sum(per_visitor.c.views), func.count()).group_by(
            per_visitor.c.day
        )
    )
    counted = {day: (int(views), visitors) for day, views, visitors in rows}

    # A visitor's hash changes daily, so visitors over the period add up day by day.
    daily = []
    for day in (first_day + timedelta(days=i) for i in range(days)):
        views, visitors = counted.get(day, (0, 0))
        daily.append(DailyVisits(day=day, views=views, visitors=visitors))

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
