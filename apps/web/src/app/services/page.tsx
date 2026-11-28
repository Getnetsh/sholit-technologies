import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { HomeIcon } from "../home-icon";
import { deliverySteps } from "../delivery-steps";
import "./services-page.css";

export const metadata: Metadata = {
  title: "Services | Sholit Technologies PLC",
  description: "Explore Sholit’s software engineering, AI, cloud, cybersecurity, and digital transformation services.",
};

const featured = [
  ["custom-software", "code", "Custom Software Development", "Build scalable, high-quality web, mobile, and enterprise software tailored to your business needs."],
  ["cloud-devops", "cloud", "Cloud Solutions & DevOps", "Modern cloud infrastructure, automation, CI/CD, and reliable operations for greater performance and scalability."],
  ["cybersecurity", "shield", "Cybersecurity", "Protect your data, systems, and users with security reviews, access management, and secure architecture."],
  ["artificial-intelligence", "chip", "Artificial Intelligence & Data Analytics", "Use AI, machine learning, and analytics to gain insights, automate processes, and support better decisions."],
  ["it-consulting", "team", "IT Consulting & Support", "Get technical guidance on architecture, implementation, maintenance, and ongoing support."],
  ["digital-transformation", "layers", "Digital Transformation", "Modernize your operations, simplify processes, and improve how your teams work."],
];

const additional = [
  ["data-analytics", "data", "Data Engineering & Analytics", "Connect data sources and turn them into reliable reporting."],
  ["product-design", "pen", "UI/UX & Product Engineering", "Design accessible, usable digital products around customer needs."],
];

export default async function ServicesPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 80) : "";
  const terms = query.toLowerCase().split(/\s+/);
  const results = query
    ? [...featured, ...additional].filter(([slug, , title, description]) =>
      terms.every((term) => `${slug} ${title} ${description}`.toLowerCase().includes(term)),
    )
    : featured;

  return (
    <main id="main" className="services-page">
      <section className="services-hero" aria-labelledby="services-hero-title">
        <div className="services-shell services-hero-inner">
          <div className="services-hero-copy">
            <nav className="services-breadcrumb" aria-label="Breadcrumb">
              <Link href="/"><HomeIcon name="home" />Home</Link><span aria-hidden="true">{"\u203a"}</span><span aria-current="page">Services</span>
            </nav>
            <h1 id="services-hero-title">Our <span>Services</span></h1>
            <p>End-to-end technology services that help organizations innovate, operate efficiently, and achieve sustainable growth in the digital era.</p>
            <div className="services-actions">
              <Link className="services-button" href="/request-a-project">Get a Free Consultation <span aria-hidden="true">{"\u2192"}</span></Link>
              <a className="services-button services-button-outline" href="#process"><span aria-hidden="true">{"\u25b6"}</span> Our Process</a>
            </div>
            <ul className="services-benefits" aria-label="Service principles">
              <li><HomeIcon name="bolt" />Expert Team</li>
              <li><HomeIcon name="shield" />Reliable &amp; Secure</li>
              <li><HomeIcon name="layers" />Scalable Solutions</li>
            </ul>
          </div>
          <div className="services-art" aria-hidden="true">
            <Image src="/images/sholit-services.webp" alt="" fill preload sizes="(max-width: 800px) 100vw, 48vw" />
          </div>
        </div>
      </section>

      <section className="services-shell services-catalog" aria-labelledby="services-list-title">
        <div className="services-section-heading">
          <p>What We Offer</p>
          <h2 id="services-list-title">Comprehensive Technology Services</h2>
          <p>We design, build, and deliver intelligent, secure, and scalable digital solutions for businesses, institutions, and enterprises.</p>
        </div>
        <form action="/services#services-list-title" method="get" className="services-mobile-search" role="search" aria-label="Search services">
          <input aria-label="Search services" name="q" type="search" placeholder="Search services…" defaultValue={query} maxLength={80} />
          <button type="submit">Search</button>
        </form>
        {query && <div className="services-results"><p>{results.length} {results.length === 1 ? "result" : "results"} for “{query}”</p><Link href="/services#services-list-title">Clear search</Link></div>}
        <ul className="services-card-grid">
          {results.map(([slug, icon, title, description]) => (
            <li key={slug}>
              <Link href={`/services/${slug}`}>
                <span className="services-card-icon"><HomeIcon name={icon} /></span>
                <div><h3>{title}</h3><p>{description}</p></div>
                <span className="services-card-arrow" aria-hidden="true">{"\u2192"}</span>
              </Link>
            </li>
          ))}
        </ul>
        {!query && <nav className="services-additional" aria-label="Additional services">
          {additional.map(([slug, , title]) => <Link key={slug} href={`/services/${slug}`}>{title} <span aria-hidden="true">{"\u2192"}</span></Link>)}
        </nav>}
      </section>

      <section className="services-process" id="process" aria-labelledby="services-process-title">
        <div className="services-shell">
          <h2 id="services-process-title">Our Process</h2>
          <ol>{deliverySteps.map(({ title, description }) => <li key={title}><h3>{title}</h3><p>{description}</p></li>)}</ol>
        </div>
      </section>
    </main>
  );
}
