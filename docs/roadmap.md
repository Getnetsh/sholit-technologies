# Implementation status

## Implemented in the repository

- Monorepo with Next.js website, FastAPI API, container builds, CI, and PostgreSQL migrations.
- Public English pages, responsive navigation, service directory, contact and project inquiry forms.
- Supabase-backed staff sign-in, server-verified roles, inquiry inbox, applications, and content publishing.
- Private PDF resume storage, bounded uploads, and optional fail-closed ClamAV scanning.
- English and Amharic assistant, Amharic public routes, optional Amharic translations for published content, and dynamic sitemap entries.
- Password recovery flow for staff accounts.
- Deployment guidance for edge limits, privacy review, backup restore drills, and scanner configuration.

## Still required before production launch

- Company owner approval of the privacy notice, response contact, and retention periods for inquiries and resumes.
- Production Supabase, hosting, email, and optional OpenAI configuration, including allowed password-recovery redirect URLs.
- A private ClamAV service with `RESUME_SCAN_REQUIRED=true` before accepting job applications.
- Hosting-provider edge rate limits and client-IP forwarding configured from verified proxy headers.
- A scheduled encrypted backup, a tested restore to a separate database, and an assigned recovery owner.
- Human review and completion of Amharic translations for each published project, article, and job. Content administrators can enter these translations; untranslated content is labeled as English.
- Production smoke checks for role enforcement, inquiry delivery, password recovery, upload scanning, backups, and mobile/desktop layouts.

Keep credentials in each environment's secret store. The website can be used before these external services are configured, but submissions, staff administration, and application scanning should not be enabled for real data until the launch items above are complete.
