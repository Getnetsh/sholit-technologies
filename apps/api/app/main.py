from app.ai_insights import router as ai_insights_router
from app.ai_business import router as ai_business_router
from app.ai_endpoints import router as ai_endpoints_router
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI

import app.crm_models
import app.pm_models
import app.audit_models

from app.admin import router as admin_router
from app.resend_inbound import router as resend_inbound_router
from app.analytics import router as analytics_router
from app.assistant import router as assistant_router
from app.careers import router as careers_router
from app.content import router as content_router
from app.crm import router as crm_router
from app.pm import router as pm_router
from app.pm_work import router as pm_work_router
from app.pm_team import router as pm_team_router
from app.inquiries import initialize_local_database, router, verify_storage
from app.request_limits import RequestLimits
from app.products import router as products_router
from app.media import router as media_router
from app.email_admin import router as email_router
from app.staff_support import public_router as password_reset_router, router as staff_support_router
from app.audit_context import AuditRequestContext
from app.audit import router as audit_router
from app.staff_accounts import router as staff_router
from app.site_blocks import router as site_blocks_router
from app.local_auth import admin_router as staff_logins_router, router as auth_router


@asynccontextmanager
async def lifespan(_: FastAPI):
    initialize_local_database()
    yield


app = FastAPI(title="Sholit Technologies API", version="0.1.0", lifespan=lifespan)
app.add_middleware(RequestLimits)
app.add_middleware(AuditRequestContext)
app.include_router(router)
app.include_router(admin_router)
app.include_router(resend_inbound_router)
app.include_router(staff_router)
app.include_router(auth_router)
app.include_router(staff_logins_router)
app.include_router(site_blocks_router)
app.include_router(audit_router)
app.include_router(analytics_router)
app.include_router(crm_router)
app.include_router(pm_router)
app.include_router(pm_work_router)
app.include_router(pm_team_router)
app.include_router(ai_business_router)
app.include_router(ai_insights_router)
app.include_router(ai_endpoints_router)
app.include_router(content_router)
app.include_router(media_router)
app.include_router(email_router)
app.include_router(password_reset_router)
app.include_router(staff_support_router)
app.include_router(careers_router)
app.include_router(assistant_router)
app.include_router(products_router)


@app.get("/health", tags=["operations"])
def health() -> dict[str, Literal["ok"]]:
    return {"status": "ok"}


@app.get("/ready", tags=["operations"])
def ready() -> dict[str, Literal["ready"]]:
    verify_storage()
    return {"status": "ready"}
