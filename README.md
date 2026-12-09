# Sholit Technologies PLC

**Engineering the Digital Future.**

This repository contains the Sholit corporate website and API, and is beginning the broader product ecosystem described by the SRS. Visitors can browse company and service information, contact Sholit, submit a project inquiry, and view the product registry. The product catalog is the first ecosystem slice; unified identity, SSO, My Sholit and comprehensive CMS administration are not complete.

## Project structure

| Path | Purpose |
| --- | --- |
| [apps/web](apps/web) | Public website built with Next.js App Router and TypeScript |
| [apps/api](apps/api) | FastAPI backend with a health endpoint and OpenAPI documentation |
| [docs/Sholit_Software_Requirements_Specification.docx](docs/Sholit_Software_Requirements_Specification.docx) | Draft platform requirements supplied for stakeholder approval |
| [docs/requirements-traceability.md](docs/requirements-traceability.md) | Requirement status, evidence and remaining work |
| [docs/roadmap.md](docs/roadmap.md) | Phased implementation plan derived from the SRS |
| [docs/deployment.md](docs/deployment.md) | Hosting setup and go-live checks for current features |
| [docs/owner-checklist.md](docs/owner-checklist.md) | Copy-ready PowerShell commands to run, check, and publish the project |

## Run locally

Install Git, Node.js 22 with npm, and Python 3.12. From PowerShell, clone the repository if you need a local copy.

```powershell
git clone https://github.com/Getnetsh/sholit-technologies.git
Set-Location sholit-technologies
```

### Website

From the repository root, run the frontend in its own terminal.

```powershell
Set-Location apps/web
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The public pages can run independently. Start the API to send inquiries.

### API

From the repository root, open a second terminal and run:

```powershell
Set-Location apps/api
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
..\..\scripts\start-api.ps1 -Python '.\.venv\Scripts\python.exe' -Reload
```

Check [API health](http://localhost:8000/health) or open [interactive API documentation](http://localhost:8000/docs).

Local development stores inquiries in the ignored `apps/api/sholit.db` SQLite database. Use fictional data for local testing. For PostgreSQL, set the API process's `DATABASE_URL` using the `postgresql+psycopg://` scheme and run `./.venv/Scripts/python.exe -m alembic upgrade head` from `apps/api` before starting the API. Use a fresh database when switching to the managed migration path.

The website sends inquiries from its server to `SHOLIT_API_URL`. The default is `http://localhost:8000`. Set the variable in the frontend environment when the API runs elsewhere.

### Docker

From the repository root, run `docker compose up -d --build --wait` to start both services, then run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-local.ps1` to check the site and API from your terminal. Compose stores local inquiry data in a named volume.

### Inquiry administration

For local development, the web app and API startup script read Supabase credentials from the repository-root `.env.local`. It can contain `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, or their `NEXT_PUBLIC_`-prefixed equivalents. The API startup script passes these to the API without printing them. For Docker or deployment, set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the environment. Create staff accounts through Supabase Auth and set their server-controlled `app_metadata.sholit_role`. Administrators can access all modules. Use `support_manager` for inquiries, `content_editor` for projects and insights, and `hr_manager` for job publishing and applications. Visit [http://localhost:3000/admin](http://localhost:3000/admin) in frontend development mode. Deployed admin sign-in requires HTTPS.

Job applications are saved in **Admin → Applications** and show a reference number on submission. To enable email confirmations and hiring alerts, configure the API's existing email sender with SMTP or Resend and set `SHOLIT_NOTIFICATION_TO` to the hiring inbox. The alert links to the staff inbox. If email delivery fails, the application and résumé remain available there.

Administrators with the `admin` or `super_admin` role can manage the product registry at [http://localhost:3000/admin/products](http://localhost:3000/admin/products). The migration seeds the eight product names and proposed addresses from the SRS. They remain unverified, and product launch links stay disabled until an authorized administrator confirms product details, domain and availability. `/afalig` also stays closed until its entry is verified and active or in beta.

### Assistant

The [assistant](http://localhost:3000/assistant) answers a limited set of public service questions in English or Amharic. Set `AI_PROVIDER=enabled`, `AI_API_URL`, `AI_API_KEY`, and `AI_MODEL` in the API process to enable generated answers using the retrieved public facts. The API serves the built-in answers when the provider is unavailable, disabled, or at its per-process quota.

## Checks

| From | Command |
| --- | --- |
| `apps/web` | `npm run typecheck` |
| `apps/web` | `npm run build` |
| `apps/api` | `./.venv/Scripts/python.exe -m pytest` |

## Implementation status

The existing website, API, inquiry flows, staff inbox, project/insight/career editor, password recovery, private resume storage and bilingual assistant remain available. The new database-backed product registry adds eight unverified SRS entries, public catalog/detail pages, ordering, publishing and admin editing, plus guarded product launch routes. It is an initial implementation slice and does not complete the SRS. See the [traceability register](docs/requirements-traceability.md) for requirement-by-requirement status and the [roadmap](docs/roadmap.md) for next phases.

Keep local credentials in ignored environment files. [`.env.example`](.env.example) documents the API URL and database connection settings.

