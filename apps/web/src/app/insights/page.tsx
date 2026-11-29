import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { apiRequest, parsePage } from "../content-api";
import type { ContentPage } from "../content-api";
import { HomeIcon } from "../home-icon";
import { siteCopy } from "../site-copy-server";
import { guides, topicFor, topics } from "./guides";
import "./insights.css";

export const metadata: Metadata = {
  title: "Blog & Insights | Sholit Technologies PLC",
  description: "Read technical guides and Sholit articles on software engineering, AI, cloud, cybersecurity, data, and digital transformation.",
};

export default async function InsightsPage({ searchParams }: {
  searchParams: Promise<{ topic?: string | string[]; q?: string | string[]; page?: string | string[] }>;
}) {
  const { topic, q, page: pageParam } = await searchParams;
  const c = await siteCopy("en");
  const highlights = (["book", "growth", "code"] as const).flatMap((icon, index) => { const label = c(`insights.highlight.${index + 1}`); return label ? [{ icon, label }] : []; });
  const selected = topics.find(([key]) => key === topic)?.[0];
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const page = selected ? 1 : parsePage(pageParam);
  const response = !selected
    ? await apiRequest(`/api/v1/content/insights?${new URLSearchParams({ page: String(page), q: query })}`)
    : null;
  const published = response?.ok ? await response.json() as ContentPage : undefined;
  const feature = !selected && !query && page === 1 ? guides[0] : undefined;
  const matching = page === 1 ? guides.filter((guide) =>
    (!selected || selected === guide.topic) && guide !== feature &&
    (!query || `${guide.title} ${guide.summary} ${topicFor(guide)[1]}`.toLowerCase().includes(query.toLowerCase())),
  ) : [];

  function resultsUrl(nextTopic?: string, nextPage = 1) {
    const params = new URLSearchParams();
    if (nextTopic) params.set("topic", nextTopic);
    if (query) params.set("q", query);
    if (nextPage > 1) params.set("page", String(nextPage));
    return `/insights${params.size ? "?" + params : ""}#article-list`;
  }

  return (
    <main id="main" className="insights-page">
      <section className="insights-hero" aria-labelledby="insights-title">
        <div className="insights-shell insights-hero-inner">
          <div className="insights-copy">
            {c("insights.pill") && <p className="insights-pill">{c("insights.pill")}</p>}
            <h1 id="insights-title">{c("insights.title")}</h1>
            {c("insights.lead") && <p>{c("insights.lead")}</p>}
            {highlights.length > 0 && <ul className="insights-highlights">
              {highlights.map(({ icon, label }) => <li key={icon}><HomeIcon name={icon} />{label}</li>)}
            </ul>}
          </div>
          <div className="insights-art" aria-hidden="true"><Image src="/images/sholit-blog.webp" alt="" fill preload sizes="(max-width: 800px) 100vw, 55vw" /></div>
        </div>
      </section>

      <div className="insights-shell insights-layout">
        <section className="insights-articles" id="article-list" aria-label="Articles">
          {feature && (
            <article className="insights-feature">
              <div className="insights-tile insights-tile-ai insights-feature-tile" aria-hidden="true"><span>Featured Article</span><HomeIcon name="chip" /></div>
              <div className="insights-feature-copy">
                <p className="insights-topic">{topicFor(feature)[1]}</p>
                <h2>{feature.title}</h2>
                <p>{feature.summary}</p>
                <Link className="insights-button" href={`/insights/guides/${feature.slug}`}>Read Full Article <span aria-hidden="true">{"\u2192"}</span></Link>
              </div>
            </article>
          )}
          {Boolean(published?.items.length) && <section className="insights-entries" aria-labelledby="published-insights-title">
            <h2 id="published-insights-title">Latest Articles</h2>
            <ul className="insights-grid">
              {published?.items.map((entry) => <li key={entry.slug}><article className="insights-card"><div className="insights-tile insights-tile-software" aria-hidden="true"><HomeIcon name="book" /></div><div className="insights-card-copy"><h3>{entry.title}</h3><p>{entry.summary}</p><Link href={`/insights/${entry.slug}`}>Read More <span aria-hidden="true">{"\u2192"}</span></Link></div></article></li>)}
            </ul>
          </section>}
          {matching.length > 0 && <section className="insights-entries" aria-labelledby="guide-list-title">
            <h2 id="guide-list-title">{selected ? topics.find(([key]) => key === selected)?.[1] : "Engineering Guides"}</h2>
            <ul className="insights-grid">
              {matching.map((guide) => {
                const [, label, icon] = topicFor(guide);
                return <li key={guide.slug}><article className="insights-card">
                  <div className={`insights-tile insights-tile-${guide.topic}`} aria-hidden="true"><HomeIcon name={icon} /></div>
                  <div className="insights-card-copy"><p className="insights-topic">{label}</p><h3>{guide.title}</h3><p>{guide.summary}</p><Link href={`/insights/guides/${guide.slug}`}>Read More <span aria-hidden="true">{"\u2192"}</span></Link></div>
                </article></li>;
              })}
            </ul>
          </section>}
          {!feature && !matching.length && !published?.items.length && <p className="insights-empty">No articles match your search.</p>}
          {!selected && !published && <p className="insights-empty">The published article feed is temporarily unavailable.</p>}
          {(page > 1 || (published?.has_next_page && page < 10000)) && <nav className="insights-pagination" aria-label="Article pages">
            {page > 1 && <Link href={resultsUrl(undefined, page - 1)}>Previous articles</Link>}
            {published?.has_next_page && page < 10000 && <Link href={resultsUrl(undefined, page + 1)}>More articles</Link>}
          </nav>}
        </section>

        <aside className="insights-sidebar" aria-label="Blog filters and links">
          <form className="insights-search" action="/insights#article-list" method="get" role="search" aria-label="Article search">
            {selected && <input type="hidden" name="topic" value={selected} />}
            <button type="submit" aria-label="Search articles"><HomeIcon name="search" /></button>
            <input type="search" name="q" aria-label="Search articles" placeholder="Search articles…" defaultValue={query} maxLength={100} />
          </form>
          <nav className="insights-topics" aria-label="Article categories">
            <h2><HomeIcon name="layers" />Categories</h2>
            <Link href={resultsUrl()} aria-current={!selected ? "page" : undefined}><HomeIcon name="book" />All Articles</Link>
            {topics.map(([key, name, icon]) => <Link key={key} href={resultsUrl(key)} aria-current={selected === key ? "page" : undefined}><HomeIcon name={icon} />{name}<span>{guides.filter((guide) => guide.topic === key).length}</span></Link>)}
          </nav>
          {c("insights.suggest.title") && <div className="insights-callout">
            <HomeIcon name="mail" />
            <h2>{c("insights.suggest.title")}</h2>
            {c("insights.suggest.text") && <p>{c("insights.suggest.text")}</p>}
            {c("insights.suggest.button") && <Link className="insights-button" href="/contact">{c("insights.suggest.button")}</Link>}
          </div>}
        </aside>
      </div>
    </main>
  );
}
