"""Simple visit counts for the admin panel: page views and daily visitors."""

import asyncio
import hashlib
import logging
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import Date, func, insert, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.sql.functions import GenericFunction

from app.config import get_settings
from app.constants import (
    BOT_MARKERS,
    INSIGHTS_TOP_PAGES,
    VISIT_BATCH_SIZE,
    VISIT_SAVE_SECONDS,
    VISIT_WAITING_MAX,
    VISITOR_HASH_LENGTH,
)
from app.models import PageView
from app.schemas.insights import DailyVisits, PageVisits, VisitInsights

logger = logging.getLogger(__name__)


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


class ViewCounter:
    """Collects page views and saves many at a time, because one write for every page
    opened was most of the database's work. A crash can lose the last few seconds."""

    def __init__(self) -> None:
        self._waiting: list[dict] = []
        self._enough = asyncio.Event()
        self._saver: asyncio.Task | None = None
        self._saving = asyncio.Lock()

    def add(self, path: str, ip: str, user_agent: str) -> None:
        if is_bot(user_agent) or len(self._waiting) >= VISIT_WAITING_MAX:
            return
        now = datetime.now(UTC)
        visitor = visitor_hash(ip, user_agent, now.date())
        self._waiting.append({"path": clean_path(path), "visitor": visitor, "viewed_at": now})
        if len(self._waiting) >= VISIT_BATCH_SIZE:
            self._enough.set()

    async def save(self, session: AsyncSession) -> None:
        async with self._saving:
            views, self._waiting = self._waiting, []
            if not views:
                return
            try:
                await session.execute(insert(PageView), views)
                await session.commit()
            except BaseException:
                self._waiting = (views + self._waiting)[:VISIT_WAITING_MAX]
                raise

    def start(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._enough = asyncio.Event()
        self._saver = asyncio.create_task(self._keep_saving(sessions))

    async def stop(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        if self._saver is not None:
            self._saver.cancel()
            await asyncio.gather(self._saver, return_exceptions=True)
            self._saver = None
        await self._try_saving(sessions)

    async def _keep_saving(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        while True:
            try:
                await asyncio.wait_for(self._enough.wait(), VISIT_SAVE_SECONDS)
            except TimeoutError:
                pass
            self._enough.clear()
            await self._try_saving(sessions)

    async def _try_saving(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        if not self._waiting:
            return
        try:
            async with sessions() as session:
                await self.save(session)
        except Exception as error:
            logger.warning("Could not save page views yet (%s).", type(error).__name__)


counter = ViewCounter()


async def get_insights(session: AsyncSession, days: int) -> VisitInsights:
    await counter.save(session)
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
