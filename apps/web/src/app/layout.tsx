import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { siteUrl } from "./site-url";
import { HomeTheme } from "./home-theme";
import { HomeIcon } from "./home-icon";
import { MobileNavigation } from "./mobile-navigation";
import "./globals.css";
import "./mockup-home.css";
import "./site-theme.css";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: "Sholit Technologies PLC",
  description: "Sholit Technologies PLC builds software, AI, and digital platforms for organizations.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="site-header">
          <div className="shell header-inner">
            <Link className="wordmark" href="/" aria-label="Sholit Technologies PLC home">
              <span className="brand-mark" aria-hidden="true">S</span>
              <span>Sholit<span className="brand-detail">Technologies PLC</span><span className="brand-tagline">Engineering the Digital Future.</span></span>
            </Link>
            <nav aria-label="Main navigation">
              <Link href="/" className="home-nav-link">Home</Link>
              <Link href="/about" className="about-nav-link">About Us</Link>
              <Link href="/services" className="services-nav-link">Services <span className="mockup-chevron" aria-hidden="true" /></Link>
              <Link href="/solutions">Solutions <span className="mockup-chevron" aria-hidden="true" /></Link>
              <Link href="/projects" className="projects-nav-link">Projects</Link>
              <Link href="/careers">Careers</Link>
              <Link href="/insights" className="insights-nav-link">Blog</Link>
              <Link href="/contact" className="about-contact-link contact-nav-link">Contact</Link>
            </nav>
            <div className="header-actions">
              <details className="services-header-search">
                <summary aria-label="Search services"><HomeIcon name="search" /></summary>
                <form action="/services#services-list-title" method="get">
                  <label htmlFor="service-query">Search services</label>
                  <div><input id="service-query" name="q" type="search" required maxLength={80} /><button type="submit">Search</button></div>
                </form>
              </details>
              <details className="header-languages">
                <summary aria-label="Choose language">EN <span className="mockup-chevron" aria-hidden="true" /></summary>
                <div><Link href="/">English</Link><Link href="/am" hrefLang="am" lang="am">{"\u12a0\u121b\u122d\u129b"}</Link></div>
              </details>
              <HomeTheme />
              <HomeTheme page="services" />
              <Link className="header-project" href="/request-a-project">Request a Project <span aria-hidden="true">{"\u2192"}</span></Link>
            </div>
            <MobileNavigation />
          </div>
        </header>
        {children}
        <footer className="site-footer">
          <div className="shell footer-inner">
            <span>Sholit Technologies PLC</span>
            <nav aria-label="Footer navigation">
              <Link href="/projects">Projects</Link>
              <Link href="/technologies">Technologies</Link>
              <Link href="/insights">Insights</Link>
              <Link href="/leadership">Leadership</Link>
              <Link href="/assistant">Assistant</Link>
              <Link href="/contact">Contact</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
