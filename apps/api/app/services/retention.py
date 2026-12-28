"""Clearing personal data once the time the privacy policy gives it is over.

Runs soon after the API starts and once a day after that. Payments are never cleared here: tax and
accounting law decides how long they stay.
"""

import asyncio
import logging
from collections.abc import Callable
from datetime import timedelta
from typing import Any

from sqlalchemy import delete, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.constants import (
    ABANDONED_ORDER_DAYS,
    ACTIVITY_KEEP_DAYS,
    APPLICATION_KEEP_DAYS,
    CLEAR_OLD_DATA_RETRY_SECONDS,
    CLEAR_OLD_DATA_SECONDS,
    CLEAR_OLD_DATA_START_SECONDS,
    UNCONFIRMED_SIGNUP_DAYS,
)
from app.database import utcnow
from app.models import AdminActivity, Application, Payment, Student

logger = logging.getLogger(__name__)


async def clear_old_data(session: AsyncSession) -> dict[str, int]:
    """Delete what is past its time. Returns how many of each were deleted."""
    now = utcnow()

    def before(days: int):
        return now - timedelta(days=days)

    old = {
        "applications": delete(Application).where(
            Application.is_kept.is_(False),
            func.coalesce(Application.ended_at, Application.created_at)
            < before(APPLICATION_KEEP_DAYS),
        ),
        # Students under 18 whose parent never confirmed the account.
        "sign-ups": delete(Student).where(
            Student.parent_email.is_not(None),
            Student.parent_confirmed_at.is_(None),
            Student.created_at < before(UNCONFIRMED_SIGNUP_DAYS),
        ),
        # No money moved, so there is no reason to keep a deleted student's name with them.
        "unpaid orders": delete(Payment).where(
            Payment.student_id.is_(None),
            Payment.status.in_(("created", "failed")),
            Payment.created_at < before(ABANDONED_ORDER_DAYS),
        ),
        "activity log": delete(AdminActivity).where(
            AdminActivity.created_at < before(ACTIVITY_KEEP_DAYS)
        ),
    }
    cleared = {}
    for name, statement in old.items():
        result = await session.execute(statement.execution_options(synchronize_session=False))
        cleared[name] = result.rowcount
    await session.commit()
    return cleared


async def clear_regularly(sessions: Callable[[], Any]) -> None:
    """Runs until the API stops. Several copies may do this at once; it does no harm."""
    await asyncio.sleep(CLEAR_OLD_DATA_START_SECONDS)
    while True:
        wait = CLEAR_OLD_DATA_SECONDS
        try:
            async with sessions() as session:
                cleared = await clear_old_data(session)
            if any(cleared.values()):
                logger.info("Cleared old data: %s", cleared)
        except Exception:
            logger.exception("Could not clear old data. Trying again in an hour.")
            wait = CLEAR_OLD_DATA_RETRY_SECONDS
        await asyncio.sleep(wait)
