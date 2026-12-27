"""How many of this copy's answers were server errors lately. Kept in memory: a new
version starts from nothing, so the old version's errors are never held against it."""

import time
from collections import deque

from app.constants import ERROR_MIN_ANSWERS, ERROR_WINDOW_SECONDS

SLOT_SECONDS = 10
# (which 10 seconds, answers, server errors)
_slots: deque[list[int]] = deque()


def _forget_old(now: int) -> None:
    while _slots and _slots[0][0] <= now - ERROR_WINDOW_SECONDS // SLOT_SECONDS:
        _slots.popleft()


def count(*, failed: bool) -> None:
    now = int(time.monotonic() // SLOT_SECONDS)
    if not _slots or _slots[-1][0] != now:
        _forget_old(now)
        _slots.append([now, 0, 0])
    _slots[-1][1] += 1
    _slots[-1][2] += failed


def report() -> dict[str, float | bool]:
    _forget_old(int(time.monotonic() // SLOT_SECONDS))
    answers = sum(slot[1] for slot in _slots)
    failed = sum(slot[2] for slot in _slots)
    return {
        "server_errors_percent": round(100 * failed / answers, 1) if answers else 0.0,
        "enough_traffic": answers >= ERROR_MIN_ANSWERS,
    }


def reset() -> None:
    _slots.clear()
