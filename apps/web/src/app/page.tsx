import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { HomeIcon } from "./home-icon";
import { deliverySteps } from "./delivery-steps";
import { projectConcepts } from "./projects/concepts";
import { ProductsShowcase } from "./products/components";

export const metadata: Metadata = {
  alternates: { languages: { en: "/", am: "/am" } },
};

const cards = [
  ["custom-software", "code", "Custom Software Development", "Scalable web, mobile and enterprise software solutions."],
  ["artificial-intelligence", "chip", "Artificial Intelligence & Machine Learning", "AI-driven applications, automation and intelligent solutions."],
  ["cloud-devops", "cloud", "Cloud Computing & DevOps", "Modern cloud infrastructure, CI/CD and reliable operations."],
  ["cybersecurity", "shield", "Cybersecurity", "Secure, resilient and trusted digital systems."],
  ["data-analytics", "data", "Data Engineering & Analytics", "Turn data into actionable insights and business value."],
  ["digital-transformation", "layers", "Digital Transformation", "Modernize processes and accelerate your digital growth."],
  ["it-consulting", "support", "IT Consulting & Support", "Expert advice, system maintenance and technical support."],
  ["product-design", "pen", "UI/UX & Product Engineering", "Human-centered, scalable and engaging digital products."],
];

const featured = [
  ["custom-software", "code", "Software Engineering"],
  ["artificial-intelligence", "chip", "Artificial Intelligence"],
  ["cloud-devops", "cloud", "Cloud & DevOps"],
];

export default function Home() {
  return (
    <main id="main" className="mockup-home">
      <section className="mockup-hero" aria-labelledby="hero-title">
        <div className="mockup-shell mockup-hero-inner">
          <div className="mockup-copy">
            <p className="mockup-label">Sholit Technologies PLC</p>
            <h1 id="hero-title">Engineering the <span>Digital Future.</span></h1>
            <p className="mockup-lead">Sholit builds custom software, AI workflows, and secure cloud platforms around the way your team works.</p>
            <div className="mockup-hero-actions">
              <Link className="mockup-button" href="/request-a-project">Start Your Project <span aria-hidden="true">{"\u2192"}</span></Link>
              <Link className="mockup-button mockup-outline" href="/solutions">Explore Our Solutions</Link>
            </div>
            <ul className="mockup-featured" aria-label="Featured capabilities">
              {featured.map(([slug, icon, title]) => <li key={slug}><Link href={`/services/${slug}`}><HomeIcon name={icon} /><span>{title}</span></Link></li>)}
            </ul>
          </div>
          <div className="mockup-globe" aria-hidden="true">
            <Image src="/images/sholit-globe.webp" alt="" fill preload sizes="(max-width: 820px) 100vw, 60vw" />
          </div>
        </div>
      </section>

      <section className="mockup-services" id="services" aria-labelledby="services-title">
        <div className="mockup-shell">
          <div className="mockup-services-heading">
            <p className="mockup-eyebrow">Our Services</p>
            <h2 id="services-title">Comprehensive Technology Services</h2>
            <p>Build a new product, improve how your team works, or modernize the systems you rely on.</p>
          </div>
          <ul className="mockup-service-grid">
            {cards.map(([slug, icon, title, description]) => (
              <li key={slug}>
                <Link href={`/services/${slug}`}>
                  <span className="mockup-service-icon"><HomeIcon name={icon} /></span>
                  <div><h3>{title}</h3><p>{description}</p></div>
                  <span className="mockup-service-arrow" aria-hidden="true">{"\u2192"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="customer-section" aria-labelledby="customer-work-title">
        <div className="mockup-shell">
          <div className="customer-section-heading">
            <div><h2 id="customer-work-title">See what we could build together</h2>
              <p>Explore solution concepts for real operational challenges.</p>
            </div>
            <Link className="customer-text-link" href="/projects">Explore projects <span aria-hidden="true">{"\u2192"}</span></Link>
          </div>
          <ul className="customer-concepts">
            {projectConcepts.slice(0, 3).map(({ title, sector, summary, icon }) => (
              <li key={title}>
                <Link href={{ pathname: "/projects", query: { q: title }, hash: "project-list" }}>
                  <span className="customer-concept-icon"><HomeIcon name={icon} /></span>
                  <div><p className="customer-category">{sector} concept</p><h3>{title}</h3><p>{summary}</p></div>
                  <span className="customer-concept-arrow" aria-hidden="true">{"\u2192"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="customer-section customer-delivery" aria-labelledby="customer-delivery-title">
        <div className="mockup-shell">
          <div className="customer-section-heading"><div><h2 id="customer-delivery-title">How we deliver a project</h2><p>See what to expect from the first conversation through launch.</p></div></div>
          <ol className="customer-steps">
            {deliverySteps.map(({ title, description }, index) => (
              <li key={title}><span aria-hidden="true">{index + 1}</span><h3>{title}</h3><p>{description}</p></li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mockup-about" id="company" aria-labelledby="company-title">
        <div className="mockup-shell mockup-about-inner">
          <div className="mockup-building">
            <Image src="/images/sholit-architecture.webp" alt="Architectural illustration featuring the Sholit brand" fill sizes="(max-width: 820px) 100vw, 30vw" />
          </div>
          <div className="mockup-company-copy">
            <Link href="/about" className="mockup-eyebrow">About Us</Link>
            <h2 id="company-title">A Technology Partner for a Digital World</h2>
            <p>Sholit Technologies PLC is a forward-thinking technology company focused on engineering intelligent, secure and scalable digital solutions that help organizations innovate, grow and succeed in an increasingly connected world.</p>
          </div>
          <div className="mockup-principles">
            <div><HomeIcon name="vision" /><div><h3>Our Vision</h3><p>To become a trusted technology partner that drives sustainable digital transformation.</p></div></div>
            <div><HomeIcon name="rocket" /><div><h3>Our Mission</h3><p>To design and deliver reliable, secure and scalable technology solutions that create lasting value.</p></div></div>
          </div>
        </div>
      </section>
      <section className="customer-section customer-cta" aria-labelledby="customer-cta-title">
        <div className="mockup-shell">
          <div><h2 id="customer-cta-title">Tell us what you’re building</h2><p>Share your goal, requirements, or the problem you need to solve.</p></div>
          <Link className="mockup-button" href="/request-a-project">Start Your Project <span aria-hidden="true">{"\u2192"}</span></Link>
        </div>
      </section>
      <ProductsShowcase />
    </main>
  );
}
