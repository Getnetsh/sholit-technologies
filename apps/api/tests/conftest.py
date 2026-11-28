

import pytest
from app.main import app
from app.request_limits import RequestLimits


@pytest.fixture(autouse=True)
def reset_request_limits():
    middleware = app.middleware_stack

    while middleware is not None:
        if isinstance(middleware, RequestLimits):
            with middleware.lock:
                middleware.buckets.clear()
        middleware = getattr(middleware, "app", None)
