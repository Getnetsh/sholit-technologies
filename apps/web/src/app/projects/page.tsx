import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { apiRequest, projectCategories } from "../content-api";
import type { ContentEntry, ContentPage } from "../content-api";
import { HomeIcon } from "../home-icon";
import { ClampedText } from "../clamped-text";
import { siteCopy } from "../site-copy-server";
import { projectImage } from "./project-image";
import "./projects.css";

export const metadata: Metadata = {
  title: "Projects | Sholit Technologies PLC",
  description: "Explore Sholit’s published projects and illustrative software concepts.",
};

const filters = [["all", "All Projects", "grid"], ...projectCategories] as const;

function ProjectCard({ entry }: { entry: ContentEntry }) {
  const concept = entry.section === "concept";
  const image = projectImage(entry);
  const href = entry.link_url || `/projects/${entry.slug}`;
  const external = href.startsWith("https://");
  const background = entry.card_background && /^#[0-9a-fA-F]{6}$/.test(entry.card_background) ? { background: entry.card_background } : undefined;
  return <li className="projects-card">
    <div className={`project-tile project-tile-${entry.card_color ?? "indigo"}${image ? " project-tile-picture" : ""}`} style={background} aria-hidden="true">
      {image ? <img src={image} alt="" loading="lazy" /> : <HomeIcon name={entry.icon ?? "code"} />}
    </div>
    <div className="projects-card-copy">
      <p className="project-sector">{entry.card_label ?? (concept ? "Concept" : "Published case study")}</p>
      <h3>{entry.title}</h3><ClampedText text={entry.summary} />
      {Boolean(entry.technologies?.length) && <ul className="project-technologies" aria-label="Technologies">{entry.technologies?.map((technology) => <li key={technology}>{technology}</li>)}</ul>}
      <Link href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>{entry.link_label ?? (concept ? "Explore Related Service" : "Read case study")} <span aria-hidden="true">{"\u2192"}</span></Link>
    </div>
  </li>;
}

export default async function ProjectsPage({ searchParams }: {
  searchParams: Promise<{ q?: string | string[]; category?: string | string[] }>;
}) {
  const input = await searchParams;
  const c = await siteCopy("en");
  const capabilities = (["code", "chip", "rocket"] as const).flatMap((icon, index) => { const label = c(`projects.capability.${index + 1}`); return label ? [{ icon, label }] : []; });
  const query = typeof input.q === "string" ? input.q.trim().slice(0, 100) : "";
  const requestedCategory = input.category;
  const category = typeof requestedCategory === "string" && filters.some(([key]) => key === requestedCategory)
    ? requestedCategory : "all";
  const response = await apiRequest(`/api/v1/content/projects?${new URLSearchParams({ page_size: "100" })}`);
  const all = response?.ok ? (await response.json() as ContentPage).items : undefined;
  const needle = query.toLowerCase();
  const matching = (all ?? []).filter((entry) =>
    (category === "all" || entry.categories?.includes(category)) &&
    (!needle || [entry.title, entry.summary, entry.card_label, ...(entry.technologies ?? [])].join(" ").toLowerCase().includes(needle)));
  const caseStudies = matching.filter((entry) => entry.section !== "concept");
  const concepts = matching.filter((entry) => entry.section === "concept");

  function resultsUrl(nextCategory: string) {
    const params = new URLSearchParams();
    if (nextCategory !== "all") params.set("category", nextCategory);
    if (query) params.set("q", query);
    return `/projects${params.size ? "?" + params : ""}#project-list`;
  }

  return (
    <main id="main" className="projects-page">
      <section className="projects-hero" aria-labelledby="projects-title">
        <div className="projects-shell projects-hero-inner">
          <div className="projects-copy">
            <nav className="projects-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span aria-hidden="true">{"\u203a"}</span><span aria-current="page">Projects</span></nav>
            {c("projects.pill") && <p className="projects-pill"><HomeIcon name="layers" />{c("projects.pill")}</p>}
            <h1 id="projects-title">{c("projects.title")} {c("projects.highlight") && <span>{c("projects.highlight")}</span>}</h1>
            {c("projects.lead") && <p>{c("projects.lead")}</p>}
            {capabilities.length > 0 && <ul className="projects-capabilities">
              {capabilities.map(({ icon, label }) => <li key={icon}><HomeIcon name={icon} />{label}</li>)}
            </ul>}
          </div>
          <div className="projects-art" aria-hidden="true"><Image src="/images/sholit-projects.webp" alt="" fill preload sizes="(max-width: 820px) 100vw, 53vw" /></div>
        </div>
      </section>

      <section className="projects-shell projects-list" id="project-list" aria-label="Portfolio">
        <div className="projects-controls">
          <nav className="projects-filters" aria-label="Portfolio filters">
            {filters.map(([key, label, icon]) => (
              <Link key={key} href={resultsUrl(key)} aria-current={category === key ? "true" : undefined}>
                <HomeIcon name={icon} />{label}
              </Link>
            ))}
          </nav>
          <form className="projects-search" action="/projects#project-list" method="get" role="search" aria-label="Search portfolio">
            {category !== "all" && <input name="category" type="hidden" value={category} />}
            <button type="submit" aria-label="Search projects"><HomeIcon name="search" /></button>
            <input aria-label="Search projects" name="q" type="search" placeholder="Search projects…" defaultValue={query} maxLength={100} />
          </form>
        </div>
        {(query || category !== "all") && <div className="projects-results"><p>{matching.length} {matching.length === 1 ? "project" : "projects"}{query ? ` matching “${query}”` : ""}</p><Link href="/projects#project-list">Clear filters</Link></div>}
        {!all && <p className="projects-notice">Projects are temporarily unavailable.</p>}
        {caseStudies.length > 0 && <div className="projects-published">
          <h2>Published case studies</h2>
          <ul className="projects-grid">{caseStudies.map((entry) => <ProjectCard key={entry.slug} entry={entry} />)}</ul>
        </div>}
        {concepts.length > 0 && <div>
          <h2 className="projects-concepts-title">Concept portfolio</h2>
          <ul className="projects-grid">{concepts.map((entry) => <ProjectCard key={entry.slug} entry={entry} />)}</ul>
        </div>}
        {all && matching.length === 0 && <p className="projects-notice">No projects match your filters.</p>}
      </section>
    </main>
  );
}
