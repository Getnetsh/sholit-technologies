import Image from "next/image";
import Link from "next/link";
import { HomeIcon } from "../home-icon";
import { localizedHref } from "../navigation-links";
import { deliveryStepDefaults, servicesAdditionalSlugs, servicesFeaturedSlugs, type Locale } from "../site-copy";
import { siteCopy } from "../site-copy-server";


const serviceIcons: Record<string, string> = {
  "custom-software": "code", "cloud-devops": "cloud", cybersecurity: "shield", "artificial-intelligence": "chip",
  "it-consulting": "team", "digital-transformation": "layers", "data-analytics": "data", "product-design": "pen",
};

export async function ServicesPageContent({ locale, q }: { locale: Locale; q?: string | string[] }) {
  const c = await siteCopy(locale);
  const am = locale === "am";
  const href = (path: string) => localizedHref(path, am);
  const card = (slug: string) => {
    const title = c(`services.card.${slug}.title`);
    return title ? [{ slug, icon: serviceIcons[slug], title, description: c(`services.card.${slug}.text`) ?? "" }] : [];
  };
  const featured = servicesFeaturedSlugs.flatMap(card);
  const additional = servicesAdditionalSlugs.flatMap(card);
  const steps = deliveryStepDefaults.flatMap((_, index) => {
    const title = c(`delivery.${index + 1}.title`);
    return title ? [{ title, description: c(`delivery.${index + 1}.text`) }] : [];
  });
  const query = typeof q === "string" ? q.trim().slice(0, 80) : "";
  const terms = query.toLowerCase().split(/\s+/);
  const results = query
    ? [...featured, ...additional].filter(({ slug, title, description }) =>
      terms.every((term) => `${slug} ${title} ${description}`.toLowerCase().includes(term)),
    )
    : featured;
  const benefits = [["bolt", c("services.benefit.1")], ["shield", c("services.benefit.2")], ["layers", c("services.benefit.3")]].filter(([, text]) => text) as [string, string][];

  return (
    <main id="main" className="services-page" lang={locale}>
      <section className="services-hero" aria-labelledby="services-hero-title">
        <div className="services-shell services-hero-inner">
          <div className="services-hero-copy">
            <nav className="services-breadcrumb" aria-label={am ? "የገጽ መንገድ" : "Breadcrumb"}>
              <Link href={href("/")}><HomeIcon name="home" />{am ? "መነሻ" : "Home"}</Link><span aria-hidden="true">{"\u203a"}</span><span aria-current="page">{am ? "አገልግሎቶች" : "Services"}</span>
            </nav>
            <h1 id="services-hero-title">{c("services.hero.title")} {c("services.hero.highlight") && <span>{c("services.hero.highlight")}</span>}</h1>
            {c("services.hero.intro") && <p>{c("services.hero.intro")}</p>}
            <div className="services-actions">
              {c("services.hero.primary") && <Link className="services-button" href={href("/request-a-project")}>{c("services.hero.primary")} <span aria-hidden="true">{"\u2192"}</span></Link>}
              {c("services.hero.secondary") && <a className="services-button services-button-outline" href="#process"><span aria-hidden="true">{"\u25b6"}</span> {c("services.hero.secondary")}</a>}
            </div>
            {benefits.length > 0 && <ul className="services-benefits" aria-label={am ? "የአገልግሎት መርሆዎች" : "Service principles"}>
              {benefits.map(([icon, text]) => <li key={icon}><HomeIcon name={icon} />{text}</li>)}
            </ul>}
          </div>
          <div className="services-art" aria-hidden="true">
            <Image src="/images/sholit-services.webp" alt="" fill preload sizes="(max-width: 800px) 100vw, 48vw" />
          </div>
        </div>
      </section>

      <section className="services-sholgo" aria-labelledby="services-sholgo-title">
        <div className="services-shell services-sholgo-inner">
          <div className="services-sholgo-copy">
            <p className="services-sholgo-eyebrow">
              <Image src="/products/sholgo.svg" alt="" width={38} height={38} />
              <span>{am ? "በቅርቡ ይመጣል" : "Coming soon"}</span>
            </p>
            <h2 id="services-sholgo-title">{am ? "ከSholGo ጋር ጉዞዎን ያቅዱ" : "Your next bus journey, made simpler"}</h2>
            <p>{am
              ? "የአውቶቡስ መነሻዎችን ያግኙ እና ጉዞዎን በአንድ ቦታ ያስተዳድሩ።"
              : "Discover bus departures and manage your journeys, all in one place."}</p>
            <div className="services-sholgo-actions">
              <Link className="services-button" href={href("/products/sholgo")}>
                {am ? "SholGoን ይመልከቱ" : "Explore SholGo"} <span aria-hidden="true">{"\u2192"}</span>
              </Link>
              <Link className="services-sholgo-updates" href={href("/products/sholgo/coming-soon")}>
                {am ? "ዜና ይቀበሉ" : "Get updates"}
              </Link>
            </div>
          </div>
          <div className="services-sholgo-art">
            <div className="services-sholgo-orbit" aria-hidden="true" />
            <Image src="/products/sholgo-share.png" alt={am ? "SholGo አውቶቡስ" : "A SholGo bus"} fill sizes="(max-width: 800px) 100vw, 48vw" />
          </div>
        </div>
      </section>

      <section className="services-shell services-catalog" aria-labelledby="services-list-title">
        <div className="services-section-heading">
          {c("services.catalog.eyebrow") && <p>{c("services.catalog.eyebrow")}</p>}
          <h2 id="services-list-title">{c("services.catalog.title")}</h2>
          {c("services.catalog.intro") && <p>{c("services.catalog.intro")}</p>}
        </div>
        <form action={`${href("/services")}#services-list-title`} method="get" className="services-mobile-search" role="search" aria-label={am ? "አገልግሎቶችን ይፈልጉ" : "Search services"}>
          <input aria-label={am ? "አገልግሎቶችን ይፈልጉ" : "Search services"} name="q" type="search" placeholder={am ? "አገልግሎቶችን ይፈልጉ…" : "Search services…"} defaultValue={query} maxLength={80} />
          <button type="submit">{am ? "ፈልግ" : "Search"}</button>
        </form>
        {query && <div className="services-results"><p>{am ? `ለ“${query}” ${results.length} ውጤቶች` : `${results.length} ${results.length === 1 ? "result" : "results"} for “${query}”`}</p><Link href={`${href("/services")}#services-list-title`}>{am ? "ፍለጋውን አጽዳ" : "Clear search"}</Link></div>}
        <ul className="services-card-grid">
          {results.map(({ slug, icon, title, description }) => (
            <li key={slug}>
              <Link href={href(`/services/${slug}`)}>
                <span className="services-card-icon"><HomeIcon name={icon} /></span>
                <div><h3>{title}</h3><p>{description}</p></div>
                <span className="services-card-arrow" aria-hidden="true">{"\u2192"}</span>
              </Link>
            </li>
          ))}
        </ul>
        {!query && additional.length > 0 && <nav className="services-additional" aria-label={am ? "ተጨማሪ አገልግሎቶች" : "Additional services"}>
          {additional.map(({ slug, title }) => <Link key={slug} href={href(`/services/${slug}`)}>{title} <span aria-hidden="true">{"\u2192"}</span></Link>)}
        </nav>}
      </section>

      {steps.length > 0 && <section className="services-process" id="process" aria-labelledby="services-process-title">
        <div className="services-shell">
          <h2 id="services-process-title">{c("services.process.title")}</h2>
          <ol>{steps.map(({ title, description }) => <li key={title}><h3>{title}</h3>{description && <p>{description}</p>}</li>)}</ol>
        </div>
      </section>}
    </main>
  );
}
