"""Work done around every request: finding out who the visitor is, the overall traffic
limit, and emptying the page cache after changes in the admin panel."""

import hmac
import logging

from fastapi import HTTPException, status
from fastapi.responses import JSONResponse
from starlette.datastructures import Headers
from starlette.requests import HTTPConnection
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.config import get_settings
from app.constants import BODY_MAX_BYTES, STUDENT_TOKEN_TYPE
from app.services import cache, error_rate, rate_limit
from app.services.auth import read_session_token, read_token

# Not counted: the host's health check, Razorpay's messages about payments, and files,
# which one page can ask for many times.
UNCOUNTED_PATHS = ("/health", "/payments/razorpay/", "/videos/")
READ_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})


logger = logging.getLogger(__name__)


class VisitorAddressMiddleware:
    """Puts the visitor's real address in ``request.client``, which the traffic limits and
    visit counts go by.

    Anyone can send an X-Forwarded-For header, so it is never simply believed. The address
    comes from the website when it proves itself with API_PROXY_SECRET, or from the part of
    X-Forwarded-For that the host's own proxies wrote (TRUSTED_PROXY_HOPS)."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app
        self.warned = False

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http":
            headers = Headers(scope=scope)
            address = self._from_website(headers) or self._from_host(headers)
            if address:
                scope["client"] = (address, 0)
                if headers.get("x-forwarded-proto") in ("http", "https"):
                    scope["scheme"] = headers["x-forwarded-proto"]
        await self.app(scope, receive, send)

    def _from_website(self, headers: Headers) -> str | None:
        given = headers.get("x-proxy-secret")
        if given is None:
            return None
        secret = get_settings().api_proxy_secret
        if secret and hmac.compare_digest(given.encode(), secret.encode()):
            return headers.get("x-visitor-address")
        if not self.warned:
            self.warned = True
            logger.warning(
                "A request came with the wrong X-Proxy-Secret. If this is the website, set the "
                "same API_PROXY_SECRET on both. Until then all its visitors share one limit."
            )
        return None

    def _from_host(self, headers: Headers) -> str | None:
        hops = get_settings().trusted_proxy_hops
        if hops <= 0:
            return None
        # Some proxies add a header of their own instead of adding to the existing one.
        chain = [
            part.strip()
            for line in headers.getlist("x-forwarded-for")
            for part in line.split(",")
            if part.strip()
        ]
        return chain[-hops] if len(chain) >= hops else None


def _signed_in(connection: HTTPConnection) -> list[str]:
    """Who the request's cookies belong to. Only the signature is checked here; the routes
    do the full check."""
    settings = get_settings()
    people = []
    student = connection.cookies.get(settings.student_cookie_name)
    if student and (student_id := read_token(student, STUDENT_TOKEN_TYPE)) is not None:
        people.append(f"student {student_id}")
    admin = connection.cookies.get(settings.session_cookie_name)
    if admin and (admin_id := read_session_token(admin)) is not None:
        people.append(f"admin {admin_id}")
    return people


class ErrorCountMiddleware:
    """Keeps count of answers and server errors over the last minutes, so a deploy can be
    taken back when a new version fails its visitors. Each copy counts its own."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["path"].startswith("/health"):
            await self.app(scope, receive, send)
            return
        status = 500

        async def note_status(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, note_status)
        except Exception:
            status = 500
            raise
        finally:
            error_rate.count(failed=status >= 500)


class TrafficLimitMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app
        self.uncounted = (*UNCOUNTED_PATHS, get_settings().media_url_prefix + "/")

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and not scope["path"].startswith(self.uncounted):
            connection = HTTPConnection(scope)
            visitor = connection.client.host if connection.client else "unknown"
            wait = await rate_limit.flood_wait(visitor, *_signed_in(connection))
            if wait:
                response = JSONResponse(
                    {"detail": "Too many requests. Please wait a minute and try again."},
                    status_code=429,
                    headers={"Retry-After": str(wait)},
                )
                await response(scope, receive, send)
                return
        await self.app(scope, receive, send)


class BodyLimitMiddleware:
    """Refuses bodies that are too large before they fill the memory or the disk. FastAPI
    reads the whole body before a route can check who sent it, so this is the only place."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    @staticmethod
    def _limit(scope: Scope) -> int:
        if scope["path"].startswith("/admin/"):
            admin = HTTPConnection(scope).cookies.get(get_settings().session_cookie_name)
            if admin and read_session_token(admin) is not None:
                settings = get_settings()
                largest = settings.max_upload_mb
                if scope["path"].startswith("/admin/courses/"):
                    largest = max(largest, settings.max_video_upload_mb)
                # Uploads come with a few other fields.
                return largest * 1024 * 1024 + BODY_MAX_BYTES
        return BODY_MAX_BYTES

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["method"] in READ_METHODS:
            await self.app(scope, receive, send)
            return
        limit = self._limit(scope)
        detail = "That is too large to send."
        declared = Headers(scope=scope).get("content-length", "")
        if declared.isdecimal() and int(declared) > limit:
            response = JSONResponse(
                {"detail": detail}, status_code=status.HTTP_413_CONTENT_TOO_LARGE
            )
            await response(scope, receive, send)
            return
        received = 0

        async def counted() -> Message:
            # The website passes bodies on in pieces, without saying how long they are.
            nonlocal received
            message = await receive()
            received += len(message.get("body", b""))
            if received > limit:
                raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, detail)
            return message

        await self.app(scope, counted, send)


class ClearCacheMiddleware:
    """Empties the page cache when an admin changes something, before the admin gets the
    answer, so the next visitor sees the change."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if (
            scope["type"] != "http"
            or scope["method"] in READ_METHODS
            or not scope["path"].startswith("/admin/")
        ):
            await self.app(scope, receive, send)
            return

        async def clear_then_send(message: Message) -> None:
            # A refused request (4xx) changed nothing. A failed one (5xx) may have.
            if message["type"] == "http.response.start" and not 400 <= message["status"] < 500:
                await cache.clear()
            await send(message)

        try:
            await self.app(scope, receive, clear_then_send)
        except Exception:
            await cache.clear()
            raise
