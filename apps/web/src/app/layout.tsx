import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { siteUrl } from "./site-url";
import { HomeTheme } from "./home-theme";
import { HomeIcon } from "./home-icon";
import { MobileNavigation } from "./mobile-navigation";
import { DesktopNavigation } from "./desktop-navigation";
import "./globals.css";
import "./mockup-home.css";
import "./site-theme.css";
import "./customer-journey.css";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: "Sholit Technologies PLC",
  description: "Sholit Technologies PLC builds software, AI, and digital platforms for organizations.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="site-header">
          <div className="shell header-inner">
            <Link className="wordmark" href="/" aria-label="Sholit Technologies PLC home">
              <span className="brand-mark" aria-hidden="true">S</span>
              <span>Sholit<span className="brand-detail">Technologies PLC</span><span className="brand-tagline">Engineering the Digital Future.</span></span>
            </Link>
            <DesktopNavigation />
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
              <Link className="header-project" href="/request-a-project">Request a Project <span aria-hidden="true">{"\u2192"}</span></Link>
            </div>
            <MobileNavigation />
          </div>
        </header>
        {children}
        <footer className="site-footer">
          <div className="shell footer-directory">
            <div className="footer-brand">
              <Link href="/">Sholit Technologies PLC</Link>
              <p>Software engineering, AI, and secure digital platforms.</p>
              <Link className="header-project" href="/request-a-project">Request a Project <span aria-hidden="true">{"\u2192"}</span></Link>
            </div>
            <nav aria-label="Explore Sholit services"><h2>Explore</h2>
              <Link href="/products">Products</Link><Link href="/services">Services</Link><Link href="/solutions">Solutions</Link>
              <Link href="/projects">Projects</Link><Link href="/insights">Blog &amp; Insights</Link>
            </nav>
            <nav aria-label="Company links"><h2>Company</h2>
              <Link href="/about">About Us</Link><Link href="/leadership">Leadership</Link>
              <Link href="/careers">Careers</Link><Link href="/technologies">Technologies</Link>
            </nav>
            <nav aria-label="Get in touch"><h2>Get in Touch</h2>
              <Link href="/contact">Contact</Link><Link href="/assistant">Sholit Assistant</Link>
              <Link href="/am" hrefLang="am" lang="am">{"\u12a0\u121b\u122d\u129b"}</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
