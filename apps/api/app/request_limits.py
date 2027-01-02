from collections import OrderedDict
from threading import Lock
from time import monotonic

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send


class RequestLimits:
    """Bound the size and frequency of public write requests before JSON parsing."""

    WINDOW_SECONDS = 60
    MAX_BUCKETS = 4096

    def __init__(self, app: ASGIApp):
        self.app = app
        self.lock = Lock()
        self.buckets: OrderedDict[tuple[str, str], tuple[float, int]] = OrderedDict()

    def allow(self, peer: str, group: str, maximum: int) -> bool:
        now = monotonic()
        key = (peer, group)
        with self.lock:
            while self.buckets:
                first = next(iter(self.buckets))
                if self.buckets[first][0] > now:
                    break
                self.buckets.popitem(last=False)
            if key in self.buckets:
                expires, count = self.buckets[key]
                if count >= maximum:
                    return False
                self.buckets[key] = (expires, count + 1)
                return True
            if len(self.buckets) >= self.MAX_BUCKETS:
                return False
            self.buckets[key] = (now + self.WINDOW_SECONDS, 1)
            return True

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path = scope["path"].rstrip("/")
        method = scope["method"]

        if path == "/api/v1/admin/media" and method == "POST":
            group, limit, maximum = "admin-media", 6 * 1024 * 1024, 30
        elif path == "/api/v1/webhooks/resend" and method == "POST":
            group, limit, maximum = "resend-webhook", 64 * 1024, 120
        elif path.startswith("/api/v1/admin/"):
            group, limit, maximum = "admin", 1024 * 1024, 300

            if method in {"POST", "PUT", "PATCH", "DELETE"}:
                group, limit, maximum = "admin-write", 1024 * 1024, 60

        elif method != "POST":
            await self.app(scope, receive, send)
            return

        elif path in {"/api/v1/contact", "/api/v1/project-inquiries"}:
            group, limit, maximum = "inquiries", 32 * 1024, 30
        elif path.startswith("/api/v1/careers/") and path.endswith("/apply"):
            group, limit, maximum = "applications", 8 * 1024 * 1024, 20
        elif path in {"/api/v1/auth/login", "/api/v1/auth/password", "/api/v1/auth/password-reset", "/api/v1/auth/password-reset/confirm"}:
            group, limit, maximum = "sign-in", 8 * 1024, 30
        elif path == "/api/v1/ai/chat":
            group, limit, maximum = "assistant", 8 * 1024, 60
        else:
            await self.app(scope, receive, send)
            return

        async def reject(status: int, detail: str, headers: dict[str, str] | None = None) -> None:
            await JSONResponse({"detail": detail}, status_code=status, headers=headers)(scope, receive, send)

        for name, value in scope["headers"]:
            if name == b"content-length":
                if not value.isdigit() or len(value) > 12:
                    await reject(400, "Invalid Content-Length.")
                    return
                if int(value) > limit:
                    await reject(413, "Request body is too large.")
                    return

        client = scope.get("client")
        if not self.allow(client[0] if client else "unknown", group, maximum):
            await reject(429, "Too many requests. Try again shortly.", {"Retry-After": str(self.WINDOW_SECONDS)})
            return

        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(chunk) > limit - len(body):
                await reject(413, "Request body is too large.")
                return
            body.extend(chunk)
            if not message.get("more_body", False):
                break

        delivered = False

        async def replay() -> Message:
            nonlocal delivered
            if delivered:
                return await receive()
            delivered = True
            return {"type": "http.request", "body": bytes(body), "more_body": False}

        await self.app(scope, replay, send)
