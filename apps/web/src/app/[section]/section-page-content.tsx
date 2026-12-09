import Image from "next/image";
import Link from "next/link";
import { apiRequest, isContentKind, parsePage } from "../content-api";
import type { ContentEntry, ContentPage } from "../content-api";
import { founders } from "../about/about-page-content";
import { HomeIcon } from "../home-icon";
import { JobFacts } from "../job-posting";
import "../careers.css";
import { jobApplicationHref } from "../job-application-link";
import { localizedHref } from "../navigation-links";
import { PageIntro } from "../page-intro";
import { services } from "../services";
import { copyLines, type Locale } from "../site-copy";
import { siteCopy } from "../site-copy-server";
import { solutionAreaDefaults } from "../site-copy-pages";
import { InquiryForm } from "./inquiry-form";

export const sectionKeys = ["leadership", "solutions", "technologies", "careers", "request-a-project"] as const;
export type SectionKey = typeof sectionKeys[number];
export const isSectionKey = (value: string): value is SectionKey => (sectionKeys as readonly string[]).includes(value);

export type SectionQuery = { page?: string | string[]; q?: string | string[]; service?: string | string[] };

const ui = {
  en: { home: "Home", about: "About Us", search: "Search", unavailable: "Listings are temporarily unavailable.", noMatch: "No results match your search.", noPage: "No entries on this page.", previous: "Previous page", next: "Next page", pages: "Listing pages", selected: "Selected service:", englishOnly: "" },
  am: { home: "ዋና ገጽ", about: "ስለ እኛ", search: "ፈልግ", unavailable: "ዝርዝሩ ለጊዜው አይገኝም።", noMatch: "ከፍለጋዎ ጋር የሚዛመድ ውጤት አልተገኘም።", noPage: "በዚህ ገጽ ላይ ምንም የለም።", previous: "ቀዳሚ ገጽ", next: "ቀጣይ ገጽ", pages: "የገጽ አሰሳ", selected: "የተመረጠው አገልግሎት፦", englishOnly: "ይህ ይዘት በእንግሊዝኛ ነው።" },
};

/** Page title and introduction for a section, used for both the page and its metadata. */
export async function sectionIntro(section: SectionKey, locale: Locale) {
  const c = await siteCopy(locale);
  return { title: c(`page.${section}.title`) ?? "", description: c(`page.${section}.description`) ?? undefined };
}

function entryText(entry: ContentEntry, locale: Locale) {
  const translated = locale === "am" && Boolean(entry.title_am && entry.summary_am && entry.body_am);
  return { translated, title: translated ? entry.title_am! : entry.title, summary: translated ? entry.summary_am! : entry.summary };
}

export async function SectionPageContent({ section, locale, query }: { section: SectionKey; locale: Locale; query: SectionQuery }) {
  const c = await siteCopy(locale);
  const t = ui[locale];
  const am = locale === "am";
  const href = (path: string) => localizedHref(path, am);
  const { title, description } = await sectionIntro(section, locale);
  const serviceSlug = typeof query.service === "string" ? query.service : undefined;
  const projectService = section === "request-a-project" ? services.find(({ slug }) => slug === serviceSlug) : undefined;
  const projectServiceName = projectService ? c(`service.${projectService.slug}.name`) ?? projectService.name : undefined;
  const page = parsePage(query.page);
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const pagination = (number: number) => `${href(`/${section}`)}?${new URLSearchParams({ page: String(number), q: search })}`;
  let entries: ContentPage | undefined;
  if (isContentKind(section)) {
    const response = await apiRequest(`/api/v1/content/${section}?${new URLSearchParams({ page: String(page), q: search })}`);
    if (response?.ok) entries = await response.json() as ContentPage;
  }
  const team = section === "leadership" ? await founders(locale) : [];
  const solutions = solutionAreaDefaults.flatMap(([icon, service], index) => {
    const heading = c(`solution.${index + 1}.title`);
    return heading ? [{ icon, service, title: heading, text: c(`solution.${index + 1}.text`) }] : [];
  });
  const fromAbout = section === "leadership";

  return (
    <main id="main" className={`shell section subpage public-page page-${section}`} lang={locale}>
      {section === "careers" ? (
        <div className="careers-hero">
          <div className="careers-hero-copy">
            <PageIntro title={title} description={description} backHref={href("/")} backLabel={t.home} />
            <a className="careers-hero-cta" href="#open-roles">
              {am ? "ክፍት የሥራ መደቦችን ይመልከቱ" : "Explore open roles"} <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="careers-hero-image">
            <Image src="/images/sholit-architecture.webp" alt="" fill sizes="(max-width: 720px) 100vw, 45vw" loading="eager" />
          </div>
        </div>
      ) : (
        <div className="themed-page-intro">
          <PageIntro title={title} description={description} backHref={href(fromAbout ? "/about" : "/")} backLabel={fromAbout ? t.about : t.home} />
          {section === "solutions" && <Image src="/images/sholit-projects.webp" alt="" fill sizes="(max-width: 720px) 100vw, 40vw" loading="eager" />}
        </div>
      )}
      {section === "careers" && (
        <section id="open-roles" className="careers-directory" aria-labelledby="open-roles-heading">
          <div className="careers-directory-header">
            <h2 id="open-roles-heading">{am ? "ክፍት የሥራ መደቦች" : "Open roles"}</h2>
            <form className="careers-search" method="get" action={`${href("/careers")}#open-roles`} role="search">
              <label className="visually-hidden" htmlFor="careers-query">{c("careers.search.label") || t.search}</label>
              <input id="careers-query" name="q" type="search" maxLength={100} defaultValue={search} placeholder={am ? "የሥራ መደብ ወይም ቦታ" : "Job title or location"} />
              <button type="submit">{t.search}</button>
            </form>
          </div>
          {!entries && <p>{t.unavailable}</p>}
          {entries?.items.length === 0 && (search ? (
            <p>{t.noMatch}</p>
          ) : page > 1 ? (
            <p>{t.noPage}</p>
          ) : (
            <section className="public-panel careers-empty-state" aria-labelledby="careers-empty-title">
              <span className="careers-empty-icon"><HomeIcon name="team" /></span>
              <div>
                <h3 id="careers-empty-title">{c("careers.empty")}</h3>
                {c("careers.empty.note") && <p>{c("careers.empty.note")}</p>}
                {c("careers.empty.cta") && <Link className="button" href={href("/contact")}>{c("careers.empty.cta")}</Link>}
              </div>
            </section>
          ))}
          <div className="job-board">
            {entries?.items.map((entry) => {
              const text = entryText(entry, locale);
              const detailHref = href(`/${section}/${entry.slug}`);
              return (
                <article className="public-panel job-card" key={entry.slug}>
                  <div className="job-card-copy" lang={am && !text.translated ? "en" : locale}>
                    <h3><Link href={detailHref}>{text.title}</Link></h3>
                    <p>{text.summary}</p>
                  </div>
                  <JobFacts entry={entry} locale={locale} />
                  <div className="job-card-actions">
                    <Link className="job-apply-link" href={jobApplicationHref(entry.slug, am)}>
                      {am ? "አሁን ያመልክቱ" : "Apply now"} <span aria-hidden="true">↗</span><span className="visually-hidden"> — {text.title}</span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          {(search || page > 1 || entries?.has_next_page) && (
            <nav className="careers-directory-nav" aria-label={t.pages}>
              {search && <Link href={`${href("/careers")}#open-roles`}>{am ? "ፍለጋን አጽዳ" : "Clear search"}</Link>}
              {page > 1 && <Link href={`${pagination(page - 1)}#open-roles`}>{t.previous}</Link>}
              {entries?.has_next_page && page < 10000 && <Link href={`${pagination(page + 1)}#open-roles`}>{t.next}</Link>}
            </nav>
          )}
        </section>
      )}
      {section === "leadership" && team.length > 0 && (
        <div className="page-details founder-grid">
          {team.map(({ name, role, initials, image }) => <article className="public-panel" key={name}>{image ? <Image className="founder-portrait" src={image} alt={name} width={96} height={96} /> : <span aria-hidden="true">{initials}</span>}<div><h2>{name}</h2>{role && <p>{role}</p>}</div></article>)}
        </div>
      )}
      {section === "solutions" && (
        <div className="page-details">
          {c("solutions.heading") && <h2>{c("solutions.heading")}</h2>}
          <ul className="solution-grid">
            {solutions.map((area) => (
              <li className="public-panel" key={area.title}>
                <HomeIcon name={area.icon} />
                <h3>{area.title}</h3>
                {area.text && <p>{area.text}</p>}
                {c("solutions.link") && <Link href={href(`/services/${area.service}`)}>{c("solutions.link")}</Link>}
              </li>
            ))}
          </ul>
          {c("solutions.button") && <Link className="button" href={href("/request-a-project")}>{c("solutions.button")}</Link>}
        </div>
      )}
      {section === "technologies" && (
        <ul className="page-details">{copyLines(c("technologies.list")).map((line) => <li key={line}>{line}</li>)}</ul>
      )}
      {section === "request-a-project" && (
        <div className="project-brief-layout">
          <div className="public-panel public-form-panel">
            <InquiryForm kind="project" locale={locale} initialProjectType={projectServiceName} key={projectService?.slug ?? "general"} />
          </div>
          <aside className="public-panel project-brief-aside" aria-labelledby="project-brief-title">
            {c("project.aside.title") && <h2 id="project-brief-title">{c("project.aside.title")}</h2>}
            {copyLines(c("project.aside.list")).length > 0 && <ul className="public-list">
              {copyLines(c("project.aside.list")).map((line) => <li key={line}>{line}</li>)}
            </ul>}
            {projectService && <p>{t.selected} <Link href={href(`/services/${projectService.slug}`)}>{projectServiceName}</Link></p>}
            {c("project.aside.next.title") && <h3>{c("project.aside.next.title")}</h3>}
            {c("project.aside.next.text") && <p>{c("project.aside.next.text")}</p>}
            {c("project.aside.contact") && <Link href={href("/contact")}>{c("project.aside.contact")}</Link>}
          </aside>
        </div>
      )}
    </main>
  );
}
