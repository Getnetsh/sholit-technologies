import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { HomeIcon } from "../home-icon";
import { services } from "../services";
import "./about.css";

export const metadata: Metadata = {
  title: "About Us | Sholit Technologies PLC",
  description: "Meet the founders of Sholit Technologies PLC and explore the mission, vision, and principles behind our work.",
};

const principles = [
  { icon: "vision", title: "Our Mission", text: "To design and deliver reliable, secure and scalable technology solutions that solve real-world challenges and create lasting value." },
  { icon: "eye", title: "Our Vision", text: "To become a trusted technology partner that drives sustainable digital transformation through innovation, intelligent engineering and world-class digital solutions." },
];

const values = [
  ["bulb", "Innovation"], ["shield", "Integrity"], ["code", "Engineering Excellence"],
  ["team", "Collaboration"], ["support", "Customer Success"], ["lock", "Security"],
  ["growth", "Continuous Improvement"],
];

const founders = [
  { name: "Zinaw Shiferaw", role: "Founder", initials: "ZS" },
  { name: "Getnet Shiferaw", role: "Co-Founder", initials: "GS" },
];

const facts = [
  { icon: "layers", value: services.length, label: "Service areas" },
  { icon: "team", value: founders.length, label: "Founders" },
  { icon: "globe", value: 2, label: "Website languages" },
  { icon: "shield", value: "Secure", label: "By design" },
];

export default function AboutPage() {
  return (
    <main id="main" className="about-page">
      <section className="about-shell about-hero" aria-labelledby="about-title">
        <div className="about-hero-copy">
          <p className="about-pill"><HomeIcon name="team" />About Sholit Technologies PLC</p>
          <h1 id="about-title">A Technology Partner<br className="about-desktop-break" /> for a Digital World</h1>
          <p>We are a forward-thinking technology company delivering intelligent, secure, and scalable digital solutions that help businesses innovate, grow, and succeed.</p>
          <div className="about-actions">
            <Link className="about-button" href="/services">Our Services <span aria-hidden="true">{"\u2192"}</span></Link>
            <a className="about-button about-button-outline" href="#founders">Meet Our Founders</a>
          </div>
        </div>
        <div className="about-hero-art">
          <div className="about-hero-picture">
            <Image src="/images/sholit-architecture.webp" alt="Architectural illustration featuring the Sholit brand" fill preload sizes="(max-width: 740px) 100vw, 52vw" />
          </div>
        </div>
      </section>

      <section className="about-shell about-principles" aria-label="Mission and vision">
        {principles.map(({ icon, title, text }) => (
          <article key={title}>
            <HomeIcon name={icon} />
            <div><h2>{title}</h2><p>{text}</p></div>
          </article>
        ))}
      </section>

      <section className="about-shell about-who" aria-labelledby="about-who-title">
        <div>
          <p className="about-eyebrow">Who We Are</p>
          <h2 id="about-who-title">Sholit Technologies PLC</h2>
          <p>We bring software engineering, artificial intelligence, and cloud technologies together to build solutions around the needs of organizations.</p>
          <Link className="about-button about-button-outline" href="/technologies">Explore Our Technologies <span aria-hidden="true">{"\u2192"}</span></Link>
        </div>
        <ul className="about-facts">
          {facts.map(({ icon, value, label }) => (
            <li key={label}><HomeIcon name={icon} /><strong>{value}</strong><span>{label}</span></li>
          ))}
        </ul>
      </section>

      <section className="about-shell about-values" aria-labelledby="about-values-title">
        <div className="about-section-title">
          <h2 id="about-values-title" className="about-eyebrow">Our Core Values</h2>
          <p>The principles that guide how we build solutions, work with our clients, and grow as a company.</p>
        </div>
        <ul>{values.map(([icon, title]) => <li key={title}><HomeIcon name={icon} /><span>{title}</span></li>)}</ul>
      </section>

      <section className="about-leadership" id="founders" aria-labelledby="about-leadership-title">
        <div className="about-shell">
          <div className="about-section-title">
            <p className="about-eyebrow">Our Leadership</p>
            <h2 id="about-leadership-title">Meet Our Founders</h2>
            <p>The vision and leadership behind Sholit Technologies PLC.</p>
          </div>
          <div className="about-founders">
            {founders.map(({ name, role, initials }) => (
              <article key={name}>
                <span className="about-monogram" aria-hidden="true">{initials}</span>
                <div><h3>{name}</h3><p>{role}</p></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="about-shell about-cta" aria-labelledby="about-cta-title">
        <div className="about-cta-art" aria-hidden="true"><Image src="/images/sholit-globe.webp" alt="" fill sizes="(max-width: 740px) 100vw, 40vw" /></div>
        <div className="about-cta-copy">
          <h2 id="about-cta-title">Let’s Build the Next Generation of Digital Solutions</h2>
          <p>Partner with Sholit Technologies PLC to turn your ideas into secure, scalable, and high-impact technology solutions.</p>
          <Link className="about-button" href="/request-a-project">Start Your Project <span aria-hidden="true">{"\u2192"}</span></Link>
        </div>
      </section>
    </main>
  );
}
