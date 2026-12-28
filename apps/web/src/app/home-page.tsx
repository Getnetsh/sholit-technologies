import Image from "next/image";
import Link from "next/link";
import { HomeIcon } from "./home-icon";
import { localizedHref } from "./navigation-links";
import { ProductShowcase } from "./product-showcase";
import { conceptCount, deliveryStepDefaults, homeServiceSlugs, type Locale } from "./site-copy";
import { siteCopy } from "./site-copy-server";

const serviceIcons: Record<string, string> = {
  "custom-software": "code", "artificial-intelligence": "chip", "cloud-devops": "cloud", cybersecurity: "shield",
  "data-analytics": "data", "digital-transformation": "layers", "it-consulting": "support", "product-design": "pen",
};
const featured = [["custom-software", "code"], ["artificial-intelligence", "chip"], ["cloud-devops", "cloud"]] as const;

// Icons for the homepage concept tiles; their text is edited under Site content.
const homeConceptIcons = ["calendar", "bus", "chip", "heart", "growth", "cart"];
const trustIcons = ["vision", "layers", "shield", "eye"];

export async function HomePage({ locale }: { locale: Locale }) {
  const c = await siteCopy(locale);
  const am = locale === "am";
  const href = (path: string) => localizedHref(path, am);
  const arrow = <span aria-hidden="true">{"→"}</span>;

  const services = homeServiceSlugs.flatMap((slug) => {
    const title = c(`home.service.${slug}.title`);
    return title ? [{ slug, title, text: c(`home.service.${slug}.text`) }] : [];
  });
  const concepts = Array.from({ length: conceptCount }, (_, index) => ({
    index: index + 1, icon: homeConceptIcons[index] ?? "layers", query: c(`home.concept.${index + 1}.title`) ?? "",
    title: c(`home.concept.${index + 1}.title`), sector: c(`home.concept.${index + 1}.sector`), text: c(`home.concept.${index + 1}.text`),
  })).filter((concept) => concept.title);
  const steps = deliveryStepDefaults.flatMap((_, index) => {
    const title = c(`delivery.${index + 1}.title`);
    return title ? [{ title, text: c(`delivery.${index + 1}.text`) }] : [];
  });
  const trustPoints = Array.from({ length: trustIcons.length }, (_, index) => ({
    title: c(`home.trust.${index + 1}.title`),
    text: c(`home.trust.${index + 1}.text`),
    icon: trustIcons[index],
  })).filter((point): point is { title: string; text: string | null; icon: string } => Boolean(point.title));
  const trustTitle = c("home.trust.title");
  const trustEyebrow = c("home.trust.eyebrow");
  const vision = c("home.about.vision.title");
  const mission = c("home.about.mission.title");

  return (
    <main id="main" className="mockup-home" lang={locale}>
      <section className="mockup-hero" aria-labelledby="hero-title">
        <div className="mockup-shell mockup-hero-inner">
          <div className="mockup-copy position-relative">
            {c("home.hero.label") && <p className="mockup-label">{c("home.hero.label")}</p>}
            <h1 id="hero-title">{c("home.hero.title")} {c("home.hero.highlight") && <span>{c("home.hero.highlight")}</span>}</h1>
            {c("home.hero.lead") && <p className="mockup-lead">{c("home.hero.lead")}</p>}
            <div className="mockup-hero-actions d-flex flex-wrap align-items-center">
              {c("home.hero.primary") && <Link className="mockup-button" href={href("/request-a-project")}>{c("home.hero.primary")} {arrow}</Link>}
              {c("home.hero.secondary") && <Link className="mockup-button mockup-outline" href={href("/projects")}>{c("home.hero.secondary")}</Link>}
            </div>
            <ul className="mockup-featured" aria-label={am ? "ዋና ብቃቶች" : "Featured capabilities"}>
              {featured.map(([slug, icon], index) => {
                const title = c(`home.hero.featured.${index + 1}`);
                return title && <li key={slug}><Link href={href(`/services/${slug}`)}><HomeIcon name={icon} /><span>{title}</span></Link></li>;
              })}
            </ul>
          </div>
          <div className="mockup-globe" aria-hidden="true">
            <Image src="/images/sholit-home-globe.svg" alt="" fill preload sizes="(max-width: 820px) 100vw, 60vw" />
            <span className="mockup-tech-tile mockup-tech-code"><HomeIcon name="code" /></span>
            <span className="mockup-tech-tile mockup-tech-cloud"><HomeIcon name="cloud" /></span>
            <span className="mockup-tech-tile mockup-tech-security"><HomeIcon name="shield" /></span>
            <span className="mockup-tech-tile mockup-tech-chip"><HomeIcon name="chip" /></span>
          </div>
        </div>
      </section>

      {trustTitle && trustPoints.length > 0 && <section className="mockup-trust" aria-labelledby="trust-title">
        <div className="mockup-shell">
          <div className="mockup-trust-heading">
            <div>
              {trustEyebrow && <p className="mockup-eyebrow">{trustEyebrow}</p>}
              <h2 id="trust-title">{trustTitle}</h2>
            </div>
          </div>
          <ul className="mockup-trust-grid">
            {trustPoints.map(({ title, text, icon }) => (
              <li key={title}>
                <span><HomeIcon name={icon} /></span>
                <div><h3>{title}</h3>{text && <p>{text}</p>}</div>
              </li>
            ))}
          </ul>
        </div>
      </section>}

      {services.length > 0 && <section className="mockup-services" id="services" aria-labelledby="services-title">
        <div className="mockup-shell">
          <div className="mockup-services-heading">
            <div className="mockup-services-title">
              {c("home.services.eyebrow") && <p className="mockup-eyebrow">{c("home.services.eyebrow")}</p>}
              <h2 id="services-title">{c("home.services.title")}</h2>
            </div>
            {c("home.services.intro") && <p>{c("home.services.intro")}</p>}
          </div>
          <ul className="mockup-service-grid">
            {services.map(({ slug, title, text }) => (
              <li key={slug}>
                <Link href={href(`/services/${slug}`)}>
                  <span className="mockup-service-icon"><HomeIcon name={serviceIcons[slug]} /></span>
                  <div><h3>{title}</h3>{text && <p>{text}</p>}</div>
                  <span className="mockup-service-arrow" aria-hidden="true">{"→"}</span>
                </Link>
              </li>
            ))}
          </ul>
          {c("home.services.link") && <div className="mockup-services-footer">
            <Link className="customer-text-link" href={href("/services")}>{c("home.services.link")} {arrow}</Link>
          </div>}
        </div>
      </section>}

      {concepts.length > 0 && <section className="customer-section" aria-labelledby="customer-work-title">
        <div className="mockup-shell">
          <div className="customer-section-heading">
            <div><h2 id="customer-work-title">{c("home.work.title")}</h2>{c("home.work.intro") && <p>{c("home.work.intro")}</p>}</div>
            {c("home.work.link") && <Link className="customer-text-link" href={href("/projects")}>{c("home.work.link")} {arrow}</Link>}
          </div>
          <ul className="customer-concepts">
            {concepts.map(({ index, icon, query, title, sector, text }) => (
              <li key={index}>
                <Link href={{ pathname: href("/projects"), query: am ? undefined : { q: query }, hash: am ? undefined : "project-list" }}>
                  <span className="customer-concept-icon"><HomeIcon name={icon} /></span>
                  <div>{sector && <p className="customer-category">{sector}</p>}<h3>{title}</h3>{text && <p>{text}</p>}</div>
                  <span className="customer-concept-arrow" aria-hidden="true">{"→"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>}

      {steps.length > 0 && <section className="customer-section customer-delivery" aria-labelledby="customer-delivery-title">
        <div className="mockup-shell">
          <div className="customer-section-heading"><div><h2 id="customer-delivery-title">{c("home.delivery.title")}</h2>{c("home.delivery.intro") && <p>{c("home.delivery.intro")}</p>}</div></div>
          <ol className="customer-steps">
            {steps.map(({ title, text }, index) => <li key={title}><span aria-hidden="true">{index + 1}</span><h3>{title}</h3>{text && <p>{text}</p>}</li>)}
          </ol>
        </div>
      </section>}

      <section className="mockup-about" id="company" aria-labelledby="company-title">
        <div className="mockup-shell mockup-about-inner">
          <div className="mockup-building">
            <Image src="/images/sholit-architecture.webp" alt={am ? "የሾሊት ምልክት ያለበት የሕንፃ ሥዕል" : "Architectural illustration featuring the Sholit brand"} fill sizes="(max-width: 820px) 100vw, 30vw" />
          </div>
          <div className="mockup-company-copy">
            {c("home.about.eyebrow") && <Link href={href("/about")} className="mockup-eyebrow">{c("home.about.eyebrow")}</Link>}
            <h2 id="company-title">{c("home.about.title")}</h2>
            {c("home.about.body") && <p>{c("home.about.body")}</p>}
          </div>
          {(vision || mission) && <div className="mockup-principles">
            {vision && <div><HomeIcon name="vision" /><div><h3>{vision}</h3><p>{c("home.about.vision.text")}</p></div></div>}
            {mission && <div><HomeIcon name="rocket" /><div><h3>{mission}</h3><p>{c("home.about.mission.text")}</p></div></div>}
          </div>}
        </div>
      </section>

      {c("home.cta.title") && <section className="customer-section customer-cta" aria-labelledby="customer-cta-title">
        <div className="mockup-shell">
          <div className="customer-cta-copy">
            <h2 id="customer-cta-title">{c("home.cta.title")}</h2>
            {c("home.cta.text") && <p>{c("home.cta.text")}</p>}
          </div>
          {c("home.cta.button") && <Link className="mockup-button" href={href("/request-a-project")}>{c("home.cta.button")} {arrow}</Link>}
        </div>
      </section>}
      <ProductShowcase locale={locale} />
    </main>
  );
}
