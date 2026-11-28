"""Generate server-owned audit request identifiers."""

from uuid import uuid4

from app.audit_service import request_identity


class AuditRequestContext:

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):

        if scope["type"] != "http":

            await self.app(scope, receive, send)
            return

        identifier = uuid4()

        token = request_identity.set(identifier)

        async def send_with_identifier(message):

            if message["type"] == "http.response.start":

                headers = [
                    (name, value)
                    for name, value in message.get("headers", [])
                    if name.lower() != b"x-request-id"
                ]

                headers.append(
                    (b"x-request-id", str(identifier).encode("ascii"))
                )

                message = dict(message, headers=headers)

            await send(message)

        try:

            await self.app(scope, receive, send_with_identifier)

        finally:

            request_identity.reset(token)
