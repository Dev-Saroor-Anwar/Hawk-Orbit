"""Work done around every request: the overall traffic limit, and emptying the page cache
after changes in the admin panel."""

from fastapi.responses import JSONResponse
from starlette.requests import HTTPConnection
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.config import get_settings
from app.services import cache, rate_limit

# Not counted: the host's health check, Razorpay's messages about payments, and files,
# which one page can ask for many times.
UNCOUNTED_PATHS = ("/health", "/payments/razorpay/", "/videos/")
READ_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})


class TrafficLimitMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app
        self.uncounted = (*UNCOUNTED_PATHS, get_settings().media_url_prefix + "/")

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and not scope["path"].startswith(self.uncounted):
            client = HTTPConnection(scope).client
            wait = await rate_limit.flood_wait(client.host if client else "unknown")
            if wait:
                response = JSONResponse(
                    {"detail": "Too many requests. Please wait a minute and try again."},
                    status_code=429,
                    headers={"Retry-After": str(wait)},
                )
                await response(scope, receive, send)
                return
        await self.app(scope, receive, send)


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
