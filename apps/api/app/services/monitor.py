"""What the hourly check (.github/workflows/monitor.yml) asks the API about: payments that
Razorpay took but the site didn't hear about, and background jobs that gave up.

The webhook and the student's own browser normally report every payment. If both miss
one, for example because the webhook address or secret is wrong and the student closed the
tab, nothing else would notice. This asks Razorpay about the recent unpaid orders and
records any payment it took, which also enrols the student and sends the receipt, so a
missed payment is fixed within the hour and the check tells someone why it happened.
"""

import logging
from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import utcnow
from app.models import Job, Payment
from app.services import payments

logger = logging.getLogger(__name__)

# Orders younger than this may still be paid in the open checkout, so they are left alone.
ORDER_SETTLE_MINUTES = 30
# Orders older than this are left alone too: Razorpay's own payment links expire first.
ORDER_LOOKBACK_DAYS = 3
# At most this many orders per check, to stay well under Razorpay's limits.
ORDERS_PER_CHECK = 50
FAILED_JOBS_HOURS = 24


@dataclass
class CheckResult:
    payments_checked: int
    payments_fixed: int
    failed_jobs: int


async def missed_payments(session: AsyncSession) -> tuple[int, int]:
    """Ask Razorpay about recent unpaid orders. Returns how many were checked and how many
    turned out to be paid."""
    if not get_settings().payments_enabled:
        return 0, 0
    now = utcnow()
    open_orders = list(
        await session.scalars(
            select(Payment)
            .where(
                Payment.status.in_(("created", "failed")),
                Payment.created_at >= now - timedelta(days=ORDER_LOOKBACK_DAYS),
                Payment.created_at <= now - timedelta(minutes=ORDER_SETTLE_MINUTES),
            )
            .order_by(Payment.created_at.desc())
            .limit(ORDERS_PER_CHECK)
        )
    )
    fixed = 0
    # Give the connection back while Razorpay answers, which can take seconds.
    await session.commit()
    attempts_per_order = await payments._order_attempts(open_orders)
    for payment, attempts in zip(open_orders, attempts_per_order, strict=True):
        # A captured attempt wins over failed ones.
        attempts.sort(key=lambda a: a.get("status") not in ("captured", "authorized"))
        for attempt in attempts:
            if await payments._apply(session, payment, attempt):
                fixed += 1
                logger.warning("Payment for order %s was missed and is now recorded.", payment.id)
                break
    return len(open_orders), fixed


async def failed_jobs(session: AsyncSession) -> int:
    since = utcnow() - timedelta(hours=FAILED_JOBS_HOURS)
    count = await session.scalar(
        select(func.count())
        .select_from(Job)
        .where(Job.status == "failed", Job.finished_at >= since)
    )
    return count or 0


async def run_check(session: AsyncSession) -> CheckResult:
    checked, fixed = await missed_payments(session)
    return CheckResult(checked, fixed, await failed_jobs(session))
