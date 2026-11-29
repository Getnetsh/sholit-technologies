# Sholit platform UI/UX audit

Audit date: 2026-11-28
Scope: Sholit Technologies website and available product source trees under `IT-Related/Projects`.

This is a source and interface review, not a WCAG certification, performance benchmark, or end-to-end audit of every screen. Independent product applications use separate frontends and preferences; the umbrella website cannot change their behavior until each application integrates the shared preference contract.

## Sholit Technologies website

| Area | Finding | Current action / remaining work |
| --- | --- | --- |
| Header and navigation | Brand text, tagline, nine links, search, language, theme, and project CTA competed for width; desktop navigation could wrap. | Compact one-row desktop header, reduce brand lockup and gaps, use the existing single-row mobile menu at narrower widths. Verify at desktop, tablet, and phone widths. |
| Theme | The header toggle only switched a local light/dark value and ignored system preference. | Add system/light/dark modes and persist the choice in a cookie scoped to `sholit.com` plus local storage. Subdomain apps still need to read the shared cookie and map it to their own theme system. |
| Language | The site has English and partial Amharic routes. The mobile language link did not preserve a nested route. | Preserve the current route, set the document language, and persist English/Amharic preference in a `sholit.com`-scoped cookie. The site still has untranslated pages and no account-level preference sync. |
| Home product showcase | The showcase displayed a short static grid before the later home sections and did not provide direct product actions. | Move it to the bottom, show all published registry entries in a keyboard-usable horizontal carousel, use product artwork, provide direct eligible launch links and Amharic labels. Reduced-motion settings disable smooth scrolling. |
| Product catalog | Registry-backed cards, details, social previews, and availability controls exist. | Keep the registry as the source of product status and destinations. Product marketing assets and copy still need owner review; launch availability remains admin controlled. |
| Content administration | Admin can manage product records and selected project, insight, and career content. | Hero copy, service cards, section order, announcements, media, header/footer, and general page blocks are still code-defined. A general CMS/page builder is not present. |
| Accessibility and motion | Focus outlines and several responsive layouts exist; reduced-motion support was not global. | Add a reduced-motion override and retain visible focus. Full keyboard, screen-reader, contrast, and WCAG 2.2 AA audits remain. |

## Product source discovery

| Product | Available source / observed architecture | Integration status |
| --- | --- | --- |
| Yeneta | `Yeneta/apps/web` is a React/Vite app with an existing theme store and multiple language dictionaries. | Has its own preferences. Shared Sholit cookie is not yet wired into the store. |
| ZMove | `TransPort/frontend/web` is part of a larger multi-service workspace. Its local branch is 39 commits ahead of its upstream branch. | No changes made in that divergent workspace. A reviewed integration target and branch synchronization are needed before standardization. |
| ZFlow | `Office Suite/apps/web` is a separate React/Vite frontend alongside desktop and server packages. | No shared Sholit preference integration found; its editor theme and locale behavior require a product-specific review. |
| SholGo | `SholGo/apps/web` is a separate Next.js app; `apps/mobile` is a separate mobile client. | Web and mobile each need integration and responsive/accessibility review. No product files changed in this pass. |
| Afalig | `Afalig_monorepo/frontend` is a separate React app with its own authentication, theme, and translation state. | Preferences are app-owned; shared Sholit settings and account integration are not present. No product files changed in this pass. |
| Dagu | A `Dagu-local-artifacts` folder is present, but no complete web source tree was identified in the inspected project root. | Product owner needs to identify the maintained source repository before an implementation audit. |
| MelaEx | No maintained source tree was identified in the inspected project root. | Product owner needs to identify the maintained source repository before an implementation audit. |
| Yeneguday | Separate product source exists. | No changes to its product functionality or access were made. Its external link remains disabled in the Sholit catalog pending an age-appropriate product review. |

## Platform-wide gaps

- There is no centralized Sholit account/identity provider, product SSO, or preference profile. The new cookie supports unauthenticated sharing across `*.sholit.com` only after each product integrates it; it cannot synchronize preferences across devices or across unrelated domains.
- Product sites have separate design systems and release processes. A shared design package, versioning policy, and named product owners are needed before a unified design-system rollout can be completed safely.
- Sholit's admin is not an ecosystem-wide CMS. The homepage hero, service catalog, general page structure, and product-specific landing pages cannot all be edited through one portal today.
- A full platform audit needs agreed desktop/tablet/mobile viewport cases, keyboard and screen-reader coverage, contrast measurements, performance budgets, and regression owners for each product.

## Change record

- The Sholit website header, theme control, route-aware language selector, product carousel, and this audit are in the current implementation pass.
- The product carousel reads the public product registry and its launch route; disabled or unavailable products do not gain a new outbound destination through the carousel.
- Full ecosystem completion remains in progress until the independent applications integrate the shared preference contract, missing product sources are identified, central identity/CMS decisions are approved, and acceptance checks are recorded for each product.
