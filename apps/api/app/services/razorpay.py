"""The few Razorpay API calls the site makes. Each returns plain dicts, so tests can
swap them out. They raise RazorpayError when Razorpay can't be reached or refuses."""

import asyncio
import logging
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)

API_BASE = "https://api.razorpay.com/v1"
TIMEOUT_SECONDS = 20

# Threads of their own, so a slow Razorpay can't hold up emails and photos.
_threads = ThreadPoolExecutor(8, thread_name_prefix="razorpay")


class RazorpayError(Exception):
    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code


async def in_thread[T](call: Callable[..., T], *args: Any) -> T:
    """Make one of the calls below without holding up other requests. It can take many
    seconds, so give the database connection back first (``session.commit()``)."""
    return await asyncio.get_running_loop().run_in_executor(_threads, call, *args)


def _call(method: str, path: str, payload: dict | None = None) -> Any:
    settings = get_settings()
    try:
        response = httpx.request(
            method,
            f"{API_BASE}{path}",
            json=payload,
            auth=(settings.razorpay_key_id, settings.razorpay_key_secret),
            timeout=TIMEOUT_SECONDS,
        )
    except httpx.HTTPError as error:
        logger.exception("Could not reach Razorpay for %s %s.", method, path)
        raise RazorpayError("Could not reach Razorpay.") from error
    if response.is_error:
        try:
            description = response.json()["error"]["description"]
        except (ValueError, KeyError, TypeError):
            description = response.text[:300]
        logger.error(
            "Razorpay refused %s %s (%s): %s", method, path, response.status_code, description
        )
        raise RazorpayError(description or "Razorpay refused the request.", response.status_code)
    return response.json()


def create_order(amount_paise: int, receipt: str, notes: dict[str, str]) -> str:
    """Create an order and return its id. One order takes any number of attempts."""
    payload = {"amount": amount_paise, "currency": "INR", "receipt": receipt, "notes": notes}
    return _call("POST", "/orders", payload)["id"]


def fetch_payment(payment_id: str) -> dict:
    return _call("GET", f"/payments/{payment_id}")


def order_payments(order_id: str) -> list[dict]:
    """Every attempt made on an order, newest first."""
    return _call("GET", f"/orders/{order_id}/payments").get("items", [])


def capture_payment(payment_id: str, amount_paise: int) -> dict:
    """Capture an authorised payment, for accounts that don't capture automatically."""
    return _call(
        "POST", f"/payments/{payment_id}/capture", {"amount": amount_paise, "currency": "INR"}
    )


def refund_payment(payment_id: str, amount_paise: int, notes: dict[str, str]) -> dict:
    """Refund this much of a payment. Returns the refund, whose ``id`` starts with
    ``rfnd_``. Razorpay repeats the notes when it reports the refund."""
    return _call(
        "POST",
        f"/payments/{payment_id}/refund",
        {"amount": amount_paise, "speed": "normal", "notes": notes},
    )
