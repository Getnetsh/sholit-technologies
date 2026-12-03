import Image from "next/image";
import Link from "next/link";
import { apiRequest } from "../content-api";
import type { ContentEntry, ContentPage } from "../content-api";
import { HomeIcon } from "../home-icon";
import { ClampedText } from "../clamped-text";
import { localizedHref } from "../navigation-links";
import { siteCopy } from "../site-copy-server";
import type { Locale } from "../site-copy";
import { projectImage } from "./project-image";
import "./projects.css";

const categoryCopy = {
  en: [
    ["all", "All Projects", "grid"],
    ["web", "Web Application", "screen"], ["mobile", "Mobile App", "phone"], ["enterprise", "Enterprise System", "layers"],
    ["ai-data", "AI & Data", "chip"], ["cloud", "Cloud & DevOps", "cloud"], ["platform", "Platform", "grid"],
  ] as const,
  am: [
    ["all", "ሁሉም ፕሮጀክቶች", "grid"],
    ["web", "የድር መተግበሪያ", "screen"], ["mobile", "የሞባይል መተግበሪያ", "phone"], ["enterprise", "የድርጅት ሥርዓት", "layers"],
    ["ai-data", "ሰው ሰራሽ አስተውሎት እና መረጃ", "chip"], ["cloud", "ደመና እና DevOps", "cloud"], ["platform", "መድረክ", "grid"],
  ] as const,
};

function text(entry: ContentEntry, locale: Locale) {
  if (locale === "am" && entry.title_am && entry.summary_am) {
    return {
      title: entry.title_am,
      summary: entry.summary_am,
      sector: entry.card_label_am ?? entry.card_label,
      linkLabel: entry.link_label_am ?? entry.link_label,
    };
  }
  return { title: entry.title, summary: entry.summary, sector: entry.card_label, linkLabel: entry.link_label };
}

function ProjectCard({ entry, locale }: { entry: ContentEntry; locale: Locale }) {
  const am = locale === "am";
  const copy = text(entry, locale);
  const concept = entry.section === "concept";
  const caseStudy = entry.section === "case_study";
  const image = projectImage(entry);
  const href = entry.link_url
    ? (/^https?:\/\//.test(entry.link_url) ? entry.link_url : localizedHref(entry.link_url, am))
    : localizedHref(`/projects/${entry.slug}`, am);
  const external = /^https:\/\//.test(href);
  const background = entry.card_background && /^#[0-9a-fA-F]{6}$/.test(entry.card_background) ? { background: entry.card_background } : undefined;
  return (
    <li className="projects-card">
      <div className={`project-tile project-tile-${entry.card_color ?? "indigo"}${image ? " project-tile-picture" : ""}`} style={background} aria-hidden="true">
        {image ? <img src={image} alt="" loading="lazy" /> : <HomeIcon name={entry.icon ?? "code"} />}
      </div>
      <div className="projects-card-copy">
        <p className={`project-kind project-kind-${concept ? "concept" : caseStudy ? "case-study" : "other"}`}>
          {concept ? (am ? "ጽንሰ-ሐሳብ" : "Concept")
            : caseStudy ? (am ? "የታተመ ጉዳይ" : "Published case study")
              : (am ? "ፕሮጀክት" : "Project")}
        </p>
        {copy.sector && <p className="project-sector">{copy.sector}</p>}
        <h3>{copy.title}</h3>
        <ClampedText text={copy.summary} locale={locale} />
        {Boolean(entry.technologies?.length) && (
          <ul className="project-technologies" aria-label={am ? "ቴክኖሎጂዎች" : "Technologies"}>
            {entry.technologies?.map((technology) => <li key={technology}>{technology}</li>)}
          </ul>
        )}
        <Link href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>
          {copy.linkLabel ?? (concept
            ? (am ? "ተዛማጅ አገልግሎትን ያስሱ" : "Explore Related Service")
            : (am ? "የጉዳዩን ታሪክ ያንብቡ" : "Read case study"))} <span aria-hidden="true">→</span>
        </Link>
      </div>
    </li>
  );
}

export async function ProjectsPageContent({ locale, searchParams }: {
  locale: Locale;
  searchParams: { q?: string | string[]; category?: string | string[] };
}) {
  const am = locale === "am";
  const c = await siteCopy(locale);
  const filters = categoryCopy[locale];
  const base = localizedHref("/projects", am);
  const query = typeof searchParams.q === "string" ? searchParams.q.trim().slice(0, 100) : "";
  const category = typeof searchParams.category === "string" && filters.some(([key]) => key === searchParams.category)
    ? searchParams.category : "all";
  const response = await apiRequest("/api/v1/content/projects?page_size=100");
  const all = response?.ok ? (await response.json() as ContentPage).items : undefined;
  const needle = query.toLowerCase();
  const matching = (all ?? []).filter((entry) => {
    const copy = text(entry, locale);
    return (category === "all" || entry.categories?.includes(category)) &&
      (!needle || [copy.title, copy.summary, copy.sector, ...(entry.technologies ?? [])].join(" ").toLowerCase().includes(needle));
  });
  const caseStudies = matching.filter((entry) => entry.section === "case_study");
  const concepts = matching.filter((entry) => entry.section === "concept");
  const otherProjects = matching.filter((entry) => entry.section !== "case_study" && entry.section !== "concept");
  const capabilities = (["code", "chip", "rocket"] as const).flatMap((icon, index) => {
    const label = c(`projects.capability.${index + 1}`);
    return label ? [{ icon, label }] : [];
  });
  function resultsUrl(nextCategory: string) {
    const params = new URLSearchParams();
    if (nextCategory !== "all") params.set("category", nextCategory);
    if (query) params.set("q", query);
    return `${base}${params.size ? "?" + params : ""}#project-list`;
  }

  return (
    <main id="main" className="projects-page" lang={locale}>
      <section className="projects-hero" aria-labelledby="projects-title">
        <div className="projects-shell projects-hero-inner">
          <div className="projects-copy">
            <nav className="projects-breadcrumb" aria-label={am ? "የገጽ መንገድ" : "Breadcrumb"}>
              <Link href={base.replace(/\/projects$/, "") || "/"}>{am ? "መነሻ" : "Home"}</Link>
              <span aria-hidden="true">›</span><span aria-current="page">{am ? "ፕሮጀክቶች" : "Projects"}</span>
            </nav>
            {c("projects.pill") && <p className="projects-pill"><HomeIcon name="layers" />{c("projects.pill")}</p>}
            <h1 id="projects-title">{c("projects.title")} {c("projects.highlight") && <span>{c("projects.highlight")}</span>}</h1>
            {c("projects.lead") && <p>{c("projects.lead")}</p>}
            {capabilities.length > 0 && <ul className="projects-capabilities">{capabilities.map(({ icon, label }) => <li key={icon}><HomeIcon name={icon} />{label}</li>)}</ul>}
          </div>
          <div className="projects-art" aria-hidden="true"><Image src="/images/sholit-projects.webp" alt="" fill preload sizes="(max-width: 820px) 100vw, 53vw" /></div>
        </div>
      </section>

      <section className="projects-shell projects-list" id="project-list" aria-label={am ? "ፖርትፎሊዮ" : "Portfolio"}>
        <div className="projects-controls">
          <nav className="projects-filters" aria-label={am ? "የፖርትፎሊዮ ማጣሪያዎች" : "Portfolio filters"}>
            {filters.map(([key, label, icon]) => (
              <Link key={key} href={resultsUrl(key)} aria-current={category === key ? "true" : undefined}><HomeIcon name={icon} />{label}</Link>
            ))}
          </nav>
          <form className="projects-search" action={`${base}#project-list`} method="get" role="search" aria-label={am ? "ፖርትፎሊዮ ፈልግ" : "Search portfolio"}>
            {category !== "all" && <input name="category" type="hidden" value={category} />}
            <button type="submit" aria-label={am ? "ፕሮጀክቶችን ይፈልጉ" : "Search projects"}><HomeIcon name="search" /></button>
            <input aria-label={am ? "ፕሮጀክቶችን ይፈልጉ" : "Search projects"} name="q" type="search" placeholder={am ? "ፕሮጀክቶችን ፈልግ…" : "Search projects…"} defaultValue={query} maxLength={100} />
          </form>
        </div>
        {(query || category !== "all") && (
          <div className="projects-results">
            <p>{matching.length} {am ? "ፕሮጀክቶች" : (matching.length === 1 ? "project" : "projects")}{query ? ` ${am ? "ለ" : "matching"} “${query}”` : ""}</p>
            <Link href={`${base}#project-list`}>{am ? "ማጣሪያዎችን አጽዳ" : "Clear filters"}</Link>
          </div>
        )}
        {!all && <p className="projects-notice">{am ? "ፕሮጀክቶች ለጊዜው አይገኙም።" : "Projects are temporarily unavailable."}</p>}
        {caseStudies.length > 0 && <div className="projects-published">
          <h2>{am ? "የታተሙ ጉዳዮች" : "Published case studies"}</h2>
          <ul className="projects-grid">{caseStudies.map((entry) => <ProjectCard key={entry.slug} entry={entry} locale={locale} />)}</ul>
        </div>}
        {concepts.length > 0 && <div>
          <h2 className="projects-concepts-title">{am ? "የጽንሰ-ሐሳብ ፖርትፎሊዮ" : "Concept portfolio"}</h2>
          <p className="projects-section-note">
            {am
              ? "ለማሳያ የቀረቡ ሀሳቦች ናቸው፤ ከደንበኛ ጋር ተሠርተው የተጠናቀቁ ፕሮጀክቶች አይደሉም።"
              : "Illustrative ideas—not commissioned client work or completed case studies."}
          </p>
          <ul className="projects-grid">{concepts.map((entry) => <ProjectCard key={entry.slug} entry={entry} locale={locale} />)}</ul>
        </div>}
        {otherProjects.length > 0 && <div>
          <h2 className="projects-concepts-title">{am ? "ሌሎች የታተሙ ፕሮጀክቶች" : "Other published projects"}</h2>
          <p className="projects-section-note">
            {am
              ? "እነዚህ ፕሮጀክቶች እንደ የሥራ ምሳሌ ወይም ጽንሰ-ሐሳብ ገና አልተመደቡም።"
              : "These projects have not been classified as a case study or a concept."}
          </p>
          <ul className="projects-grid">{otherProjects.map((entry) => <ProjectCard key={entry.slug} entry={entry} locale={locale} />)}</ul>
        </div>}
        {all && matching.length === 0 && <p className="projects-notice">{am ? "ከማጣሪያዎቹ ጋር የሚዛመዱ ፕሮጀክቶች አልተገኙም።" : "No projects match your filters."}</p>}
      </section>
    </main>
  );
}
