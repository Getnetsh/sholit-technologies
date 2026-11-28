# Sholit platform implementation roadmap

The attached SRS defines the target product ecosystem. This repository already contains the corporate site, API, inquiry flows and staff publishing tools. The new product registry is the first implementation slice. The SRS is still marked as a draft, and product capabilities, domains, identity systems and service targets must be confirmed before they are described as live or approved.

The latest platform UI pass compacts the Sholit header, adds system/light/dark preference handling for the umbrella site, stores unauthenticated theme/language choices in shared `sholit.com` cookies, and adds a responsive bottom-of-home product carousel in English and Amharic. Independent product apps have not yet been wired to consume those shared preferences. See [platform-ui-audit.md](platform-ui-audit.md) for source discovery and known integration gaps.

## Phase 1 — Corporate product discovery

- **In progress:** Create a database-backed product registry seeded with the eight names and proposed domains from the SRS.
- **In progress:** Add admin create, edit, order, publish, verify and delete controls; show unverified records without enabling their outbound destinations.
- **In progress:** Add the public product directory, product detail pages and guarded launch routes, including the temporary Afalig redirect.
- **In progress:** Archive and restore product records without losing their registry data.
- **Pending:** Confirm product facts and domain ownership with each product owner, then add approved descriptions, audience, benefits, imagery, availability and destinations.
- **Pending:** Verify all product flows using acceptance case AT-01.

## Phase 2 — Corporate CMS coverage

- Inventory all public pages, fields, navigation, banners, media, legal copy, SEO metadata and locales.
- Extend the current project, insight and career editor into a reusable page/block system with review, preview, scheduled publication, archive/restore, revision history and audit records.
- Add a media library with safe upload, replacement and reference tracking.
- Add menu, footer, theme, redirect and localized content management.
- Keep code-controlled templates and security policy changes under engineering review.

## Phase 3 — Identity and account linking

- Review the eight products' existing authentication and session systems with their owners.
- Define the central identity service, OpenID Connect/OAuth 2.0 clients, account linking and rollback plan.
- Preserve each product's data and eligibility rules; integrate only products whose owners and systems are ready.
- Confirm Afalig federation support separately; a marketing redirect is not SSO.

## Phase 4 — My Sholit and centralized administration

- Build user profile, security and privacy settings, connected accounts, active session controls and product onboarding status.
- Build a product switcher based on verified registry and access grants.
- Add scoped roles, time-limited grants, delegated administration, access requests and audit history.
- Enforce every permission on the API and test direct requests, not only the UI.

## Phase 5 — Release readiness

- Complete the requirement traceability register and acceptance evidence for all SRS IDs.
- Resolve privacy, consent, retention, backup, recovery, monitoring and incident ownership.
- Audit WCAG 2.2 AA, responsive behavior, search indexing, media handling and product outage isolation.
- Approve performance, availability, recovery and revocation targets; gather measurements under agreed conditions.
- Release only when requirements are tested and verified, or an owner-approved exception records the blocker and remediation plan.

See [requirements-traceability.md](requirements-traceability.md) for requirement-by-requirement status and [deployment.md](deployment.md) for the existing website/API operating steps. The SRS remains the target; the current implementation must not be described as the complete ecosystem.
