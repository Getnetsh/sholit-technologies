# SRS requirements traceability

Source: [Sholit Software Requirements Specification, version 1.0](Sholit_Software_Requirements_Specification.docx), marked draft for stakeholder approval. This register tracks code and evidence; it does not treat a requirement as complete because a screen or placeholder exists.

Status values follow the SRS: **Pending**, **In progress**, **Blocked**, **Implemented**, **Tested**, **Verified**. “In progress” means some related code exists or work has started, but the full requirement is incomplete or acceptance evidence is missing. No requirement is marked tested or verified until the corresponding acceptance case has evidence.

| ID | Status | Owner | Evidence or remaining work |
| --- | --- | --- | --- |
| WEB-01 | In progress | Engineering / Design | Responsive Next.js site exists in `apps/web/src/app`; compact responsive header, three-mode site theme, and reduced-motion support are implemented. Full viewport, accessibility, and visual benchmark sign-off remain; see `platform-ui-audit.md`. |
| WEB-02 | In progress | Product / Content | Company and service pages exist; product, news, resources and support content need verified source material and CMS coverage. |
| WEB-03 | In progress | Engineering / Product | Shared compact navigation and route-aware English/Amharic switching exist. Navigation remains code-configured and there is no account menu, product mega-menu, or cross-product identity. |
| WEB-04 | In progress | Product / Content | Product cards, detail pages, share previews, and the bottom-of-home product carousel read `apps/api/app/products.py`; product owner review of copy, brand assets, and destinations remains. |
| WEB-05 | In progress | Engineering / Product | Product registry API/admin supports create, edit, delete, sort order, publish, verification and five availability states. CRUD and authorization acceptance is pending. |
| WEB-06 | In progress | Product owner / Engineering | `/afalig` uses a guarded 307 to `https://afalig.com` only after verification and active/beta availability. DNS, destination ownership and redirect acceptance remain unverified. |
| WEB-07 | In progress | Engineering | Registry-backed directory and detail routes exist; reusable landing-page sections and verified product data remain. |
| CMS-01 | Pending | Engineering / Content | No general page/block editor, reusable section layout, rich text, table or page builder. |
| CMS-02 | Pending | Engineering / Content | Hero, announcement, campaign, CTA and button content are not generally configurable. |
| CMS-03 | Pending | Engineering / Content | Header, footer and navigation are still code-defined. |
| CMS-04 | In progress | Engineering / Product | Product descriptions, benefits and media URL fields exist; services remain static and no managed media library exists. |
| CMS-05 | In progress | Content owner | Projects, insights and careers are editable; company/about, contact, FAQ, help, news and legal content are not fully managed. |
| CMS-06 | In progress | Engineering / Content | Basic metadata and Amharic content fields exist; CMS SEO, canonical, social metadata and alt-text controls remain. |
| CMS-07 | In progress | Engineering | Admin can CRUD, reorder, archive and restore product entries; existing content supports CRUD. Duplicate and full page/menu control are missing. |
| CMS-08 | Pending | Engineering / Design | No visual page builder, reusable component catalog or responsive preview. |
| CMS-09 | Pending | Engineering / Security | No media library or upload/reference lifecycle; current product media fields accept validated HTTPS URLs only. |
| CMS-10 | In progress | Engineering / Content | Draft/publish flags exist; review, approval, preview, scheduling and archiving workflows are missing. |
| CMS-11 | In progress | Engineering / Content | Products can be archived/restored and permanent deletes have a confirmation step; content revisions, authorship history, diff, rollback and restore remain missing. |
| CMS-12 | In progress | Security / Engineering | API enforces current roles; product management is limited to `admin`/`super_admin`, but reviewer, publisher and scoped product roles are not implemented. |
| CMS-13 | In progress | Engineering / Content | Product slugs, approved launch hosts and optional Amharic fields exist; general redirect, menu hierarchy and SEO controls are missing. |
| CMS-14 | In progress | Engineering | Existing content API supports search and pagination; no bulk operations, content-wide inventory or audit log. |
| CMS-15 | In progress | Engineering / QA | Public API reads use no-store and deleted/unpublished entries are hidden. Cache propagation and acceptance evidence remain. |
| CMS-16 | In progress | Security / Engineering | API input validation, HTTPS destination allowlists and escaped plain text rendering exist; rich text and media upload sanitation are not implemented. |
| CMS-17 | Pending | Design / Engineering | Brand assets, theme tokens and templates are not admin-configurable. |
| CMS-18 | Blocked | Product owners / Engineering | Independent product sites and their CMS/auth capabilities have not been inspected; document integration gaps after discovery. |
| IAM-01 | In progress | Identity / Security | Staff sign-in and password recovery use Supabase Auth; public registration, verification, MFA and user security management are missing. |
| IAM-02 | Pending | Identity / Engineering | No Sholit OIDC/OAuth provider or product SSO clients. |
| IAM-03 | Blocked | Product owners / Identity | Existing product identity systems and account-linking capabilities have not been reviewed. |
| IAM-04 | Blocked | Product owners / Data | Product data, subscriptions, roles, settings and migration/rollback constraints are unknown. |
| IAM-05 | In progress | Identity / Engineering | Staff cookie session and local sign-out exist; centralized product sessions, refresh, revocation and logout are missing. |
| IAM-06 | Blocked | Product owners / Privacy | Product onboarding fields, documents and verified-data reuse needs are unknown. |
| IAM-07 | Pending | Identity / Product | No centralized onboarding workflow or activation status. |
| IAM-08 | Blocked | Afalig owner / Identity | Afalig authentication/federation support is unknown. `/afalig` is only a guarded marketing redirect, not SSO. |
| IAM-09 | Pending | Identity / Engineering | No cross-client Sholit identity integration. |
| USR-01 | Pending | Product / Identity | No My Sholit profile, security, privacy, session, device or connected-account dashboard. |
| USR-02 | In progress | Product / Engineering | Product directory exists; there is no user-specific access, onboarding, subscription or licensing dashboard. |
| USR-03 | Pending | Identity / Engineering | No authenticated product switcher. |
| ADM-01 | In progress | Security / Engineering | Staff admin covers inquiries, applications, content and the product registry; no ecosystem-wide user/access portal. |
| ADM-02 | Pending | Identity / Security | No product access grants, denials, suspension or revocation. |
| ADM-03 | In progress | Security / Engineering | Existing module roles are server-checked; granular cross-product RBAC is missing. |
| ADM-04 | Pending | Security | No time-limited grants, separation-of-duties rules or privilege-escalation controls for product access. |
| ADM-05 | In progress | Engineering / Operations | Inquiry and application lists exist; no user directory, access matrix, bulk assignment or approval workflow. |
| ADM-06 | Pending | Identity / Security | No product session revocation, centralized access audit or prompt revocation propagation. |
| ADM-07 | Pending | Security / Product | No scoped delegated product administrator model. |
| ARC-01 | In progress | Architecture / Engineering | Separate content, inquiries and product registry APIs exist; identity and access management are not centralized. |
| ARC-02 | In progress | Architecture / Engineering | Content, submissions, resumes and products have database entities; linked identities, grants, onboarding, media, revisions and audit events are missing. |
| ARC-03 | Blocked | Product owners / Architecture | Product deployments, data boundaries and integration constraints require discovery before design. |
| ARC-04 | In progress | Operations / Engineering | Backup/restore guidance and health/readiness endpoints exist; scheduled backups, monitoring and tested rollback are outstanding. |
| NFR-01 | In progress | Security / Engineering | API role checks, bounded request limits, secure recovery and upload scanning support exist; integrated security verification remains. |
| NFR-02 | In progress | Privacy / Product owner | Consent text exists; approved privacy notice, purpose/retention/deletion rules and cross-product sharing controls remain. |
| NFR-03 | In progress | Design / QA | Focus outlines, responsive controls, keyboard carousel actions, and reduced-motion handling exist; no WCAG 2.2 AA audit or assistive-technology evidence. |
| NFR-04 | In progress | Engineering / QA | Next image optimization and error states exist; performance measurement and product-outage isolation tests remain. |
| NFR-05 | In progress | Engineering / SEO | Metadata, robots and sitemap exist; complete SEO controls and indexing verification remain. |
| NFR-06 | Pending | Operations / Security | Monitoring, incident handling, broken-link checks and operational alerts are not configured. |
| NFR-07 | Pending | Stakeholders / Operations | LCP, publication latency, availability, load conditions, exclusions, recovery and revocation targets need approval. |
| AT-01 | Pending | QA / Product | Verify eight registry entries, product links, status behavior, ordering and guarded Afalig redirect. |
| AT-02 | Pending | QA / Content | Inventory all public content types; test authorization, CRUD, publishing, visibility, cache, restoration and audit history. |
| AT-03 | Pending | QA / Content | Test page/menu/media/header/footer/SEO/legal/localization and rollback; verify direct unauthorized API access. |
| AT-04 | Blocked | QA / Identity / Product owners | Requires approved identity design and product SSO integrations. |
| AT-05 | Blocked | QA / Identity / Product owners | Requires product onboarding and eligibility requirements. |
| AT-06 | Pending | QA / Security | Test multi-product roles, grants, revocation, direct API enforcement, delegation and audit records. |
| AT-07 | Pending | QA / Operations | Test restore, outage isolation, security, privacy, accessibility, responsiveness, performance and regression. |
| AT-08 | Pending | Release owner | Release gate not met; record blockers and obtain explicit exceptions before release. |

## Initial product registry data

The migration seeds Dagu, Yeneta, Yeneguday, Melaex, Zmove, Zflow, Afalig and SholGo using the names and proposed addresses in the SRS. Each entry is published in the directory but marked `verified=false`, has no availability state, and cannot launch externally. This makes the required names discoverable without treating proposed domains or capabilities as confirmed. A product owner must verify details and set an availability state before launch links work.

## Evidence policy

The website typecheck/build are useful project checks, but they do not verify the SRS acceptance cases. Link test files and run/deployment evidence here as those cases are completed. Record the accountable role and any approved exception with the relevant requirement; do not mark a requirement tested or verified based only on its code existing.
