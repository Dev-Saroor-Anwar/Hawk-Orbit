"""Things that happen at the same moment, on a real PostgreSQL, which locks rows and has a
limited number of connections. Makes a database of its own:

TEST_DATABASE_URL=postgresql://… uv run pytest tests/test_overlaps_postgres.py
"""

import asyncio
import os
import threading
import time
import uuid
from collections.abc import Awaitable, Callable

import asyncpg
import httpx
import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import Settings
from app.database import Base
from app.dependencies import get_session
from app.main import app
from app.models import Certificate, Course, Enrollment, Lesson, LessonProgress, Payment, Student
from app.services import learning, payments, razorpay
from app.services.access import add_months
from tests import test_payments
from tests.test_payments import FakeRazorpay

SERVER = os.environ.get("TEST_DATABASE_URL")

pytestmark = pytest.mark.skipif(not SERVER, reason="TEST_DATABASE_URL is not set")

rzp = test_payments.rzp

type Sessions = async_sessionmaker[AsyncSession]


def on_postgres(scenario: Callable[[Sessions], Awaitable[None]]) -> None:
    """Run it with three connections, one student and one paid course with one lesson."""

    async def run() -> None:
        name = f"overlaps_{uuid.uuid4().hex[:8]}"
        server = await asyncpg.connect(SERVER)
        await server.execute(f"CREATE DATABASE {name}")
        url = Settings(database_url=SERVER.rsplit("/", 1)[0] + f"/{name}").database_url
        engine = create_async_engine(url, pool_size=3, max_overflow=0, pool_timeout=1)
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        try:
            async with engine.begin() as connection:
                await connection.run_sync(Base.metadata.create_all)
            async with sessions() as session:
                session.add(Student(email="asha@example.com", name="Asha", password_hash="x"))
                course = Course(title="Web", slug="web", price_inr=499, is_published=True)
                course.lessons = [Lesson(title="One", video_url="https://youtu.be/dQw4w9WgXcQ")]
                session.add(course)
                await session.commit()
            await scenario(sessions)
        finally:
            await engine.dispose()
            await server.execute(f"DROP DATABASE {name} WITH (FORCE)")
            await server.close()

    asyncio.run(run())


def slowly(call: Callable, seconds: float) -> Callable:
    def wait(*args) -> object:
        time.sleep(seconds)
        return call(*args)

    return wait


async def student_in(session: AsyncSession) -> Student:
    return await session.scalar(select(Student))


async def checkout(sessions: Sessions) -> str:
    async with sessions() as session:
        return (await payments.start_checkout(session, await student_in(session), "web")).order_id


async def check(sessions: Sessions) -> str:
    async with sessions() as session:
        return (await payments.check_open_orders(session, await student_in(session), "web")).status


async def report(sessions: Sessions, entity: dict) -> bool:
    async with sessions() as session:
        payment = await payments._payment_for_order(session, entity["order_id"])
        return await payments._apply(session, payment, entity)


async def only(sessions: Sessions, model: type):
    async with sessions() as session:
        return (await session.scalars(select(model))).unique().one()


def test_checkouts_at_once_share_one_order(
    rzp: FakeRazorpay, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Razorpay answers all of them at the same moment.
    together = threading.Barrier(6, timeout=5)

    def create_order(*args) -> str:
        together.wait()
        return rzp.create_order(*args)

    monkeypatch.setattr(razorpay, "create_order", create_order)

    async def scenario(sessions: Sessions) -> None:
        orders = await asyncio.gather(*(checkout(sessions) for _ in range(6)))
        assert len(set(orders)) == 1
        assert (await only(sessions, Payment)).razorpay_order_id == orders[0]

    on_postgres(scenario)


def test_a_slow_razorpay_does_not_hold_up_others(
    rzp: FakeRazorpay, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def scenario(sessions: Sessions) -> None:
        order = await checkout(sessions)
        rzp.pay(order, "pay_1", state="authorized")
        for name in ("order_payments", "capture_payment", "refund_payment"):
            monkeypatch.setattr(razorpay, name, slowly(getattr(rzp, name), 1.5))

        async def everyone_else(during: list[asyncio.Task]) -> None:
            while not all(task.done() for task in during):
                async with sessions() as session:
                    # Raises when no connection comes free within a second.
                    await session.scalar(select(func.count(Course.id)))
                await asyncio.sleep(0.05)

        checks = [asyncio.create_task(check(sessions)) for _ in range(8)]
        await asyncio.wait_for(everyone_else(checks), 20)
        assert {task.result() for task in checks} == {"paid"}

        async def refund() -> str:
            async with sessions() as session:
                return (await payments.refund(session, 1, remove_access=True)).status

        refunds = [asyncio.create_task(refund()) for _ in range(5)]
        await asyncio.wait_for(everyone_else(refunds), 20)

    on_postgres(scenario)


def test_an_old_failure_cannot_undo_a_payment(
    rzp: FakeRazorpay, monkeypatch: pytest.MonkeyPatch
) -> None:
    asked, answer = threading.Event(), threading.Event()

    async def scenario(sessions: Sessions) -> None:
        order = await checkout(sessions)
        failed = dict(rzp.pay(order, "pay_0", state="failed"))

        def stale(order_id: str) -> list[dict]:
            asked.set()
            answer.wait(5)
            return [failed]

        monkeypatch.setattr(razorpay, "order_payments", stale)
        looking = asyncio.create_task(check(sessions))
        await asyncio.to_thread(asked.wait, 5)
        # The money arrives while Razorpay is still answering about the failed try.
        paid = rzp.pay(order, "pay_1")
        assert await report(sessions, paid)
        end = (await only(sessions, Enrollment)).expires_at
        answer.set()
        assert await looking == "paid"
        assert (await only(sessions, Payment)).status == "paid"

        monkeypatch.setattr(razorpay, "order_payments", rzp.order_payments)
        assert await check(sessions) == "paid"
        assert not await report(sessions, paid)
        assert (await only(sessions, Enrollment)).expires_at == end

    on_postgres(scenario)


def test_a_renewal_refund_reported_twice_at_once_takes_one_period(rzp: FakeRazorpay) -> None:
    async def scenario(sessions: Sessions) -> None:
        assert await report(sessions, rzp.pay(await checkout(sessions), "pay_1"))
        async with sessions() as session:
            enrollment = await session.scalar(select(Enrollment))
            enrollment.expires_at = start = payments.utcnow()
            await session.commit()
        assert await report(sessions, rzp.pay(await checkout(sessions), "pay_2"))
        renewed = (await only(sessions, Enrollment)).expires_at
        payload = {
            "refund": {"entity": {"id": "rfnd_1", "payment_id": "pay_2"}},
            "payment": {"entity": {"amount_refunded": 5000}},
        }

        async def webhook() -> None:
            async with sessions() as session:
                await payments._refund_reported(session, payload)

        async def admin() -> None:
            async with sessions() as session:
                await payments.refund(session, 2, remove_access=True)

        await asyncio.gather(admin(), webhook(), webhook())
        ends = (await only(sessions, Enrollment)).expires_at
        assert ends == add_months(renewed, -4)
        assert abs((ends - start).total_seconds()) < 4 * 24 * 3600

    on_postgres(scenario)


def test_a_double_click_marks_a_lesson_once(rzp: FakeRazorpay) -> None:
    async def scenario(sessions: Sessions) -> None:
        assert await report(sessions, rzp.pay(await checkout(sessions), "pay_1"))

        async def click() -> int:
            async with sessions() as session:
                student = await student_in(session)
                learned = await learning.complete_lesson(session, student, "web", 1)
                return learned.progress.lessons_done

        assert await asyncio.gather(*(click() for _ in range(3))) == [1, 1, 1]
        await only(sessions, LessonProgress)
        await only(sessions, Certificate)

    on_postgres(scenario)


def test_values_the_database_refuses_are_not_server_errors() -> None:
    async def scenario(sessions: Sessions) -> None:
        async def use_this_database():
            async with sessions() as session:
                yield session

        app.dependency_overrides[get_session] = use_this_database
        try:
            transport = httpx.ASGITransport(app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                message = {"kind": "contact", "name": "A\u0000", "email": "a@example.com"}
                for response in (
                    await client.get("/courses/a%00b"),
                    await client.get("/certificates/a%00b"),
                    await client.get(f"/courses/lessons/{10**30}/video"),
                    await client.post("/applications", json=message),
                ):
                    assert response.status_code in (404, 422), response.text
        finally:
            app.dependency_overrides.clear()

    on_postgres(scenario)
