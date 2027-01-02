from alembic import context

import app.ai_endpoints
import app.careers
import app.crm_models
import app.pm_models
import app.audit_models
import app.products
import app.media
import app.staff_support
import app.site_blocks
import app.local_auth
from app.inquiries import Base, engine


if context.is_offline_mode():
    context.configure(url=engine.url, target_metadata=Base.metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=Base.metadata)
        with context.begin_transaction():
            context.run_migrations()
