# Deploy the current Sholit implementation

## API and database

1. Provision a PostgreSQL database. Set the API's `DATABASE_URL` with the `postgresql+psycopg://` URL and the provider's TLS settings.
2. On Render, set the service root to `apps/api`. Install dependencies with `python -m pip install -r requirements.txt`.
3. Run `python -m alembic upgrade head` once per release before starting the API. Start it with `python -m uvicorn app.main:app --host 0.0.0.0 --port "$PORT"`.
4. Set `/ready` as the service health check. It verifies the application tables are readable. `/health` checks whether the process is serving requests.
5. Use a database account scoped to this application. PostgreSQL migrations enable row-level security on submissions, content, resumes and products. The role running the API needs the permissions its routes require; the current setup assumes the API uses the table owner, which PostgreSQL permits to bypass row-level security by default. Review that assumption before using a more restricted runtime role.
6. For optional inquiry alerts, set `RESEND_API_KEY`, `SHOLIT_NOTIFICATION_FROM` (a sender on a verified domain), and `SHOLIT_NOTIFICATION_TO` (a staff inbox) in the API environment. Alerts contain the reference and inquiry type. Review the full submission in the staff inbox. Failed alerts are logged and submissions remain available. Delivery is best-effort.
7. For job applications, provide a private ClamAV daemon reachable by the API and set `CLAMAV_HOST`, optional `CLAMAV_PORT` (default `3310`), and `RESUME_SCAN_REQUIRED=true`. The API fails closed when scanning is required but unavailable, rejects flagged PDFs, and only stores clean uploads. Keep the scanner network-private. Without these settings, local development accepts structurally valid PDFs without malware scanning.

## Hostinger VPS

The repository includes `scripts/deploy-hostinger.sh`, adapted from the existing SholGo product deployment pattern. It syncs this app to `/opt/sholit`, builds and starts its Docker Compose services, waits for the API and website health checks, then adds an HTTPS route to the shared Caddy instance after validating the candidate configuration. It backs up the current Caddyfile before changing it and leaves existing containers and data directories alone. By default it targets `root@2.25.240.19` and `https://sholit.com`; pass another `user@host` as the first argument, or override `DEPLOY_HOST` or `SHOLIT_SITE_URL`, when needed. SSH key access is required; do not put a server password in the repository.

### Deploying as a team member

Contributors deploy with the same script, like SholGo, as the key-only `deploy` user on the VPS. It is in the `docker` group and has no password:

```
scripts/deploy-hostinger.sh deploy@2.25.240.19
```

- To grant access, send the server owner your SSH **public** key (`~/.ssh/id_ed25519.pub`). The owner appends it to `/home/deploy/.ssh/authorized_keys`. Remove the line to revoke access. Never share a private key or a server password.
- Each deploy backs up the database to `/opt/sholit/backups` first, keeping the last 30 copies.
- A root deploy hands `/opt/sholit` back to `deploy` afterwards, so the owner and contributors can deploy in turn. `/opt/sholit/.env` stays owned by root and is only readable by the `deploy` group. Only root can change it, and only root can add the Caddy route the first time.
- Docker group membership is root-equivalent on the shared VPS, which also runs the other Sholit products. Give `deploy` access only to people trusted with the whole server.

The deployment uses the persistent Compose volume for the local SQLite database and binds the site/API to localhost ports `3033`/`3034`, leaving the shared Caddy container as the only public web entry point. It sets `RESUME_SCAN_REQUIRED=true`; until a private scanner is configured, resume submissions fail closed. Staff administration also needs this Sholit deployment's Supabase Auth URL and publishable key configured in `/opt/sholit/.env`; credentials from another product are not interchangeable. Add those values directly on the server, never to Git.

## Website

1. Import the repository into Vercel with `apps/web` as the root directory and Next.js as the framework.
2. Set `SHOLIT_API_URL` to the deployed API's HTTPS origin and `SHOLIT_SITE_URL` to the website's public HTTPS origin at build time. The website uses its public origin for sitemap and language metadata. The Next.js server forwards inquiries to the API.
3. Set the Supabase URL and publishable key in both applications if staff should be able to access the inbox. Assign staff roles as described in the [README](../README.md).
4. In Supabase Auth, allow the redirect URL `https://YOUR_SITE/admin/reset-password` (and the local URL for development). The staff sign-in page sends recovery emails without revealing whether an address is registered. Verify the email template completes the recovery redirect and test password reset with a staff test account.
5. Once the site is reachable over HTTPS, use fictional data to verify the contact form, project wizard, staff sign-in, password recovery, and role enforcement.

## Before accepting public submissions

- Configure edge limits on the website and API before public launch. The API applies body-size limits and per-process rate limits to contact, project inquiry, application, and assistant requests. Forwarded web requests may share one API-facing IP. Add client-aware limits at the hosting edge, and only trust forwarded IP headers from verified proxies. Suggested starting limits: 10 inquiries per IP per 10 minutes, 5 applications per IP per 10 minutes, and 20 assistant questions per IP per minute; tune these against expected legitimate use.
- Approve and publish a privacy notice and retention schedule before collecting real submissions. Name the organization responsible for the data, the response contact, purposes, service providers, retention periods for inquiries and resumes, deletion process, and applicable user rights. Do not publish the site until the company owner fills in and approves those details.
- For PostgreSQL, schedule encrypted `pg_dump --format=custom` backups in the database provider or a restricted backup job, retain them according to the approved schedule, and limit restore access. Test restoring a recent backup to a separate empty database before launch and at least quarterly. For Compose's SQLite volume, use SQLite's online backup API; do not copy a live database file as an ordinary file. Follow the [backup and restore runbook](backup-and-restore.md). Restrict backup copies because inquiries contain contact details and resumes.
- Verify production logging excludes form bodies, credentials, and session tokens.
- Set `RESUME_SCAN_REQUIRED=true` with a private ClamAV service before enabling applications. Set and document a resume retention period and deletion process before accepting real resumes.
- If the assistant uses an external AI provider, apply a shared provider quota when deploying multiple API instances.
- Keep `/ready` as the API health check, alert on sustained failures, and document who can run the restore procedure and how to rotate database, Supabase, mail, and model credentials.
- Run the GitHub Actions checks and review a deployed mobile and desktop preview.
