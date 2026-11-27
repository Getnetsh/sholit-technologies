# Deploy the current Sholit implementation

## API and database

1. Provision a PostgreSQL database. Set the API's `DATABASE_URL` with the `postgresql+psycopg://` URL and the provider's TLS settings.
2. On Render, set the service root to `apps/api`. Install dependencies with `python -m pip install -r requirements.txt`.
3. Run `python -m alembic upgrade head` once per release before starting the API. Start it with `python -m uvicorn app.main:app --host 0.0.0.0 --port "$PORT"`.
4. Set `/ready` as the service health check. It verifies the application tables are readable. `/health` checks whether the process is serving requests.
5. Use a database account scoped to this application. The submissions migration enables row-level security in PostgreSQL. The role running the API needs permission to insert and read submissions. The initial migration assumes the API uses the table owner, which PostgreSQL permits to bypass row-level security by default.
6. For optional inquiry alerts, set `RESEND_API_KEY`, `SHOLIT_NOTIFICATION_FROM` (a sender on a verified domain), and `SHOLIT_NOTIFICATION_TO` (a staff inbox) in the API environment. Alerts contain the reference and inquiry type. Review the full submission in the staff inbox. Failed alerts are logged and submissions remain available. Delivery is best-effort.

## Website

1. Import the repository into Vercel with `apps/web` as the root directory and Next.js as the framework.
2. Set `SHOLIT_API_URL` to the deployed API's HTTPS origin and `SHOLIT_SITE_URL` to the website's public HTTPS origin at build time. The website uses its public origin for sitemap and language metadata. The Next.js server forwards inquiries to the API.
3. Set the Supabase URL and publishable key in both applications if staff should be able to access the inbox. Assign staff roles as described in the [README](../README.md).
4. Once the site is reachable over HTTPS, use fictional data to verify the contact form, project wizard, staff sign-in, and role enforcement.

## Before accepting public submissions

- Configure edge limits on the website and API before public launch. The API applies its own body-size limits and per-process rate limits to contact, project inquiry, application, and assistant requests. Requests forwarded by the website may share one API-facing IP. Configure client-aware limits at the website edge and only trust forwarded IP headers from verified proxies.
- Review the consent text and publish an approved privacy policy and retention schedule.
- Confirm backups are enabled and test restoring to a separate database. Restrict access to backup copies because inquiries contain contact details.
- Verify production logging excludes form bodies, credentials, and session tokens.
- Add malware scanning and a retention policy for uploaded PDFs before enabling applications. The current upload path checks size and PDF markers and restricts resume downloads to authorized staff.
- If the assistant uses OpenAI, apply a shared provider quota when deploying multiple API instances.
- Run the GitHub Actions checks and review a deployed mobile and desktop preview.
