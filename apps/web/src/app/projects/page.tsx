import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { apiRequest, parsePage } from "../content-api";
import type { ContentPage } from "../content-api";
import { HomeIcon } from "../home-icon";
import { projectConcepts } from "./concepts";
import "./projects.css";

export const metadata: Metadata = {
  title: "Projects | Sholit Technologies PLC",
  description: "Explore Sholit’s published projects and illustrative software concepts.",
};

const filters = [
  ["all", "All Projects", "grid"], ["web", "Web Application", "screen"], ["mobile", "Mobile App", "phone"],
  ["enterprise", "Enterprise System", "layers"], ["ai-data", "AI & Data", "chip"],
  ["cloud", "Cloud & DevOps", "cloud"], ["platform", "Platform", "grid"],
];

export default async function ProjectsPage({ searchParams }: {
  searchParams: Promise<{ q?: string | string[]; category?: string | string[]; page?: string | string[] }>;
}) {
  const input = await searchParams;
  const query = typeof input.q === "string" ? input.q.trim().slice(0, 100) : "";
  const requestedCategory = input.category;
  const category = typeof requestedCategory === "string" && filters.some(([key]) => key === requestedCategory)
    ? requestedCategory : "all";
  const page = category === "all" ? parsePage(input.page) : 1;
  const matchingConcepts = projectConcepts.filter(({ categories, title, sector, summary, technologies }) =>
    (category === "all" || categories.includes(category)) &&
    (!query || `${title} ${sector} ${summary} ${technologies.join(" ")}`.toLowerCase().includes(query.toLowerCase())),
  );
  const response = category === "all"
    ? await apiRequest(`/api/v1/content/projects?${new URLSearchParams({ page: String(page), q: query })}`)
    : null;
  const published = response?.ok ? await response.json() as ContentPage : undefined;

  function resultsUrl(nextCategory: string, nextPage = 1) {
    const params = new URLSearchParams();
    if (nextCategory !== "all") params.set("category", nextCategory);
    if (query) params.set("q", query);
    if (nextPage > 1) params.set("page", String(nextPage));
    return `/projects${params.size ? "?" + params : ""}#project-list`;
  }

  return (
    <main id="main" className="projects-page">
      <section className="projects-hero" aria-labelledby="projects-title">
        <div className="projects-shell projects-hero-inner">
          <div className="projects-copy">
            <nav className="projects-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span aria-hidden="true">{"\u203a"}</span><span aria-current="page">Projects</span></nav>
            <p className="projects-pill"><HomeIcon name="layers" />Our Projects &amp; Portfolio</p>
            <h1 id="projects-title">Real-World Solutions That <span>Create Impact</span></h1>
            <p>Explore how software, data, and cloud platforms can solve business challenges and support digital transformation.</p>
            <ul className="projects-capabilities">
              <li><HomeIcon name="code" />Custom Solutions</li>
              <li><HomeIcon name="chip" />Modern Technologies</li>
              <li><HomeIcon name="rocket" />Real Business Needs</li>
            </ul>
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
        {(query || category !== "all") && <div className="projects-results"><p>{matchingConcepts.length} {matchingConcepts.length === 1 ? "concept" : "concepts"}{query ? ` matching “${query}”` : ""}</p><Link href="/projects#project-list">Clear filters</Link></div>}
        {category === "all" && !published && <p className="projects-notice">Published case studies are temporarily unavailable.</p>}
        {Boolean(published?.items.length) && (
          <div className="projects-published">
            <h2>Published case studies</h2>
            <ul className="projects-grid">
              {published?.items.map((entry) => (
                <li className="projects-card" key={entry.slug}>
                  <div className="project-tile project-tile-indigo" aria-hidden="true"><HomeIcon name="code" /></div>
                  <div className="projects-card-copy">
                    <p className="project-sector">Published case study</p>
                    <h3>{entry.title}</h3>
                    <p>{entry.summary}</p>
                    <Link href={`/projects/${entry.slug}`} aria-label={`Read case study: ${entry.title}`}>Read case study <span aria-hidden="true">→</span></Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        {page === 1 && matchingConcepts.length > 0 && (
          <div>
            <h2 className="projects-concepts-title">Concept portfolio</h2>
            <ul className="projects-grid">
              {matchingConcepts.map(({ title, sector, icon, color, service, summary, technologies }) => (
                <li className="projects-card" key={title}>
                  <div className={`project-tile project-tile-${color}`} aria-hidden="true"><HomeIcon name={icon} /></div>
                  <div className="projects-card-copy">
                    <p className="project-sector">{sector}</p>
                    <h3>{title}</h3><p>{summary}</p>
                    <ul className="project-technologies" aria-label="Example technologies">{technologies.map((technology) => <li key={technology}>{technology}</li>)}</ul>
                    <Link href={`/services/${service}`}>Explore Related Service <span aria-hidden="true">{"\u2192"}</span></Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        {matchingConcepts.length === 0 && !published?.items.length && <p className="projects-notice">No projects match your filters.</p>}
        {(page > 1 || published?.has_next_page) && <nav className="projects-pagination" aria-label="Case study pages">
          {page > 1 && <Link href={resultsUrl("all", page - 1)}>Previous projects</Link>}
          {published?.has_next_page && page < 10000 && <Link href={resultsUrl("all", page + 1)}>More published projects</Link>}
        </nav>}
      </section>
    </main>
  );
}
