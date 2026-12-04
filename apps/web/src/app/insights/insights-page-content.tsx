import Image from "next/image";
import Link from "next/link";
import { apiRequest, parsePage } from "../content-api";
import type { ContentEntry, ContentPage } from "../content-api";
import { HomeIcon } from "../home-icon";
import { localizedHref } from "../navigation-links";
import { siteCopy } from "../site-copy-server";
import type { Locale } from "../site-copy";
import { guideText, guides, topicFor, topics } from "./guides";
import "./insights.css";

const topicNames = {
  en: topics,
  am: [
    ["ai", "ሰው ሰራሽ አስተውሎት", "chip"],
    ["software", "የሶፍትዌር ምህንድስና", "code"],
    ["cloud", "ደመና እና DevOps", "cloud"],
    ["security", "የሳይበር ደህንነት", "shield"],
    ["data", "መረጃ እና ትንተና", "growth"],
    ["transformation", "ዲጂታል ለውጥ", "layers"],
  ] as const,
};

function publishedText(entry: ContentEntry, locale: Locale) {
  const translated = locale === "am" && Boolean(entry.title_am && entry.summary_am);
  return {
    translated,
    title: translated ? entry.title_am! : entry.title,
    summary: translated ? entry.summary_am! : entry.summary,
  };
}

export async function InsightsPageContent({ locale, searchParams }: {
  locale: Locale;
  searchParams: { topic?: string | string[]; q?: string | string[]; page?: string | string[] };
}) {
  const am = locale === "am";
  const c = await siteCopy(locale);
  const base = localizedHref("/insights", am);
  const selectedKey = topicNames[locale].find(([key]) => key === searchParams.topic)?.[0];
  const query = typeof searchParams.q === "string" ? searchParams.q.trim().slice(0, 100) : "";
  const page = selectedKey ? 1 : parsePage(searchParams.page);
  const response = !selectedKey
    ? await apiRequest(`/api/v1/content/insights?${new URLSearchParams({ page: String(page), q: query })}`)
    : null;
  const published = response?.ok ? await response.json() as ContentPage : undefined;
  const feature = !selectedKey && !query && page === 1 ? guides[0] : undefined;
  const matching = page === 1 ? guides.filter((guide) => {
    const [, englishLabel] = topicFor(guide);
    const label = topicNames[locale].find(([key]) => key === guide.topic)?.[1] ?? englishLabel;
    const searchableText = `${guide.title} ${guide.summary} ${guide.am.title} ${guide.am.summary} ${englishLabel} ${label}`;
    return (!selectedKey || selectedKey === guide.topic) && guide !== feature &&
      (!query || searchableText.toLowerCase().includes(query.toLowerCase()));
  }) : [];
  const highlights = (["book", "growth", "code"] as const).flatMap((icon, index) => {
    const label = c(`insights.highlight.${index + 1}`);
    return label ? [{ icon, label }] : [];
  });

  function resultsUrl(nextTopic?: string, nextPage = 1) {
    const params = new URLSearchParams();
    if (nextTopic) params.set("topic", nextTopic);
    if (query) params.set("q", query);
    if (nextPage > 1) params.set("page", String(nextPage));
    return `${base}${params.size ? "?" + params : ""}#article-list`;
  }

  return (
    <main id="main" className="insights-page" lang={locale}>
      <section className="insights-hero" aria-labelledby="insights-title">
        <div className="insights-shell insights-hero-inner">
          <div className="insights-copy">
            {c("insights.pill") && <p className="insights-pill">{c("insights.pill")}</p>}
            <h1 id="insights-title">{c("insights.title")}</h1>
            {c("insights.lead") && <p>{c("insights.lead")}</p>}
            {highlights.length > 0 && <ul className="insights-highlights">{highlights.map(({ icon, label }) => <li key={icon}><HomeIcon name={icon} />{label}</li>)}</ul>}
          </div>
          <div className="insights-art" aria-hidden="true"><Image src="/images/sholit-blog.webp" alt="" fill preload sizes="(max-width: 800px) 100vw, 55vw" /></div>
        </div>
      </section>

      <div className="insights-shell insights-layout">
        <section className="insights-articles" id="article-list" aria-label={am ? "ጽሑፎች" : "Articles"}>
          {feature && (
            <article className="insights-feature" lang={locale}>
              <div className="insights-tile insights-tile-ai insights-feature-tile" aria-hidden="true"><span>{am ? "ተለይቶ የቀረበ ጽሑፍ" : "Featured Article"}</span><HomeIcon name="chip" /></div>
              <div className="insights-feature-copy">
                <p className="insights-topic">{topicNames[locale].find(([key]) => key === feature.topic)?.[1] ?? topicFor(feature)[1]}</p>
                <h2>{guideText(feature, locale).title}</h2>
                <p>{guideText(feature, locale).summary}</p>
                <Link className="insights-button" href={localizedHref(`/insights/guides/${feature.slug}`, am)}>{am ? "ሙሉ ጽሑፍ ያንብቡ" : "Read Full Article"} <span aria-hidden="true">→</span></Link>
              </div>
            </article>
          )}
          {Boolean(published?.items.length) && (
            <section className="insights-entries" aria-labelledby="published-insights-title">
              <h2 id="published-insights-title">{am ? "የቅርብ ጊዜ ጽሑፎች" : "Latest Articles"}</h2>
              <ul className="insights-grid">
                {published?.items.map((entry) => {
                  const text = publishedText(entry, locale);
                  return (
                    <li key={entry.slug}>
                      <article className="insights-card" lang={text.translated ? "am" : "en"}>
                        <div className="insights-tile insights-tile-software" aria-hidden="true"><HomeIcon name="book" /></div>
                        <div className="insights-card-copy">
                          <h3>{text.title}</h3><p>{text.summary}</p>
                          <Link href={localizedHref(`/insights/${entry.slug}`, am)}>{am ? "ተጨማሪ ያንብቡ" : "Read More"} <span aria-hidden="true">→</span></Link>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {matching.length > 0 && (
            <section className="insights-entries" aria-labelledby="guide-list-title">
              <h2 id="guide-list-title">{selectedKey ? topicNames[locale].find(([key]) => key === selectedKey)?.[1] : (am ? "የምህንድስና መመሪያዎች" : "Engineering Guides")}</h2>
              <ul className="insights-grid">
                {matching.map((guide) => {
                  const [, englishLabel, icon] = topicFor(guide);
                  const label = topicNames[locale].find(([key]) => key === guide.topic)?.[1] ?? englishLabel;
                  const text = guideText(guide, locale);
                  return (
                    <li key={guide.slug}>
                      <article className="insights-card" lang={locale}>
                        <div className={`insights-tile insights-tile-${guide.topic}`} aria-hidden="true"><HomeIcon name={icon} /></div>
                        <div className="insights-card-copy">
                          <p className="insights-topic">{label}</p><h3>{text.title}</h3><p>{text.summary}</p>
                          <Link href={localizedHref(`/insights/guides/${guide.slug}`, am)}>{am ? "ተጨማሪ ያንብቡ" : "Read More"} <span aria-hidden="true">→</span></Link>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {!feature && !matching.length && !published?.items.length && <p className="insights-empty">{am ? "ከፍለጋዎ ጋር የሚዛመዱ ጽሑፎች አልተገኙም።" : "No articles match your search."}</p>}
          {!selectedKey && !published && <p className="insights-empty">{am ? "የታተሙ ጽሑፎች ለጊዜው አይገኙም።" : "The published article feed is temporarily unavailable."}</p>}
          {(page > 1 || (published?.has_next_page && page < 10000)) && (
            <nav className="insights-pagination" aria-label={am ? "የገጽ አሰሳ" : "Article pages"}>
              {page > 1 && <Link href={resultsUrl(undefined, page - 1)}>{am ? "ቀዳሚ ጽሑፎች" : "Previous articles"}</Link>}
              {published?.has_next_page && page < 10000 && <Link href={resultsUrl(undefined, page + 1)}>{am ? "ተጨማሪ ጽሑፎች" : "More articles"}</Link>}
            </nav>
          )}
        </section>

        <aside className="insights-sidebar" aria-label={am ? "የጽሑፍ ማጣሪያዎች እና አገናኞች" : "Blog filters and links"}>
          <form className="insights-search" action={`${base}#article-list`} method="get" role="search" aria-label={am ? "ጽሑፍ ፈልግ" : "Article search"}>
            {selectedKey && <input type="hidden" name="topic" value={selectedKey} />}
            <button type="submit" aria-label={am ? "ጽሑፎችን ይፈልጉ" : "Search articles"}><HomeIcon name="search" /></button>
            <input type="search" name="q" aria-label={am ? "ጽሑፎችን ይፈልጉ" : "Search articles"} placeholder={am ? "ጽሑፎችን ፈልግ…" : "Search articles…"} defaultValue={query} maxLength={100} />
          </form>
          <nav className="insights-topics" aria-label={am ? "የጽሑፍ ምድቦች" : "Article categories"}>
            <h2><HomeIcon name="layers" />{am ? "ምድቦች" : "Categories"}</h2>
            <div className="insights-topic-links">
              <Link href={resultsUrl()} aria-current={!selectedKey ? "page" : undefined}><HomeIcon name="book" />{am ? "ሁሉም ጽሑፎች" : "All Articles"}</Link>
              {topicNames[locale].map(([key, name, icon]) => (
                <Link key={key} href={resultsUrl(key)} aria-current={selectedKey === key ? "page" : undefined}>
                  <HomeIcon name={icon} />{name}<span>{guides.filter((guide) => guide.topic === key).length}</span>
                </Link>
              ))}
            </div>
          </nav>
          {c("insights.suggest.title") && (
            <div className="insights-callout">
              <HomeIcon name="mail" /><h2>{c("insights.suggest.title")}</h2>
              {c("insights.suggest.text") && <p>{c("insights.suggest.text")}</p>}
              {c("insights.suggest.button") && <Link className="insights-button" href={localizedHref("/contact", am)}>{c("insights.suggest.button")}</Link>}
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
