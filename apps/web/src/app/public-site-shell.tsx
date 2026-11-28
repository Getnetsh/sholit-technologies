"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import Link from "next/link";
import { HomeTheme } from "./home-theme";
import { HomeIcon } from "./home-icon";
import BrandMark from "./brand-mark";
import { MobileNavigation } from "./mobile-navigation";
import { DesktopNavigation } from "./desktop-navigation";
import { isAmharicPath, languageSwitchPath, localizedPath } from "./navigation-links";

export default function PublicSiteShell({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();

  const isAdmin =
    pathname === "/admin" ||
    pathname.startsWith("/admin/");
  const amharic = isAmharicPath(pathname);
  const languageHref = languageSwitchPath(pathname);

  if (isAdmin) {
    return (
      <div className="enterprise-admin-root">
        {children}
      </div>
    );
  }

  return (
    <>
        <header className="site-header" lang={amharic ? "am" : "en"}>
          <div className="shell header-inner">
            <Link className="wordmark" href={amharic ? "/am" : "/"} aria-label="Sholit Technologies PLC home" lang="en">
              <BrandMark />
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
                <summary aria-label="Choose language">{amharic ? "አማ" : "EN"} <span className="mockup-chevron" aria-hidden="true" /></summary>
                <div>
                  <Link href={amharic ? languageHref : pathname} hrefLang="en" lang="en">English</Link>
                  <Link href={amharic ? pathname : languageHref} hrefLang="am" lang="am">{"\u12a0\u121b\u122d\u129b"}</Link>
                </div>
              </details>
              <HomeTheme />
              <Link className="header-project" href={localizedPath("/request-a-project", amharic)}>
                {amharic ? "ፕሮጀክት ይጀምሩ" : "Request a Project"} <span aria-hidden="true">{"\u2192"}</span>
              </Link>
            </div>
            <MobileNavigation />
          </div>
        </header>
        {children}
        <footer className="site-footer" lang={amharic ? "am" : "en"}>
          <div className="shell footer-directory">
            <div className="footer-brand">
              <Link href={amharic ? "/am" : "/"} lang="en">Sholit Technologies PLC</Link>
              <p>{amharic ? "ለድርጅቶች የሶፍትዌር፣ የሰው ሰራሽ አስተውሎት እና ዲጂታል መፍትሔዎች።" : "Software engineering, AI, and secure digital platforms."}</p>
              <Link className="header-project" href={localizedPath("/request-a-project", amharic)}>
                {amharic ? "ፕሮጀክት ይጀምሩ" : "Request a Project"} <span aria-hidden="true">{"\u2192"}</span>
              </Link>
            </div>
            <nav aria-label={amharic ? "የሾሊት አገልግሎቶች" : "Explore Sholit services"}><h2>{amharic ? "አስስ" : "Explore"}</h2>
              <Link href={localizedPath("/services", amharic)}>{amharic ? "አገልግሎቶች" : "Services"}</Link>
              <Link href={localizedPath("/solutions", amharic)}>{amharic ? "መፍትሔዎች" : "Solutions"}</Link>
              <Link href={localizedPath("/projects", amharic)}>{amharic ? "ፕሮጀክቶች" : "Projects"}</Link>
              <Link href={localizedPath("/insights", amharic)}>{amharic ? "ጽሑፎች" : "Blog & Insights"}</Link>
            </nav>
            <nav aria-label={amharic ? "የኩባንያ መረጃ" : "Company links"}><h2>{amharic ? "ኩባንያ" : "Company"}</h2>
              <Link href={localizedPath("/about", amharic)}>{amharic ? "ስለ እኛ" : "About Us"}</Link>
              <Link href={localizedPath("/leadership", amharic)}>{amharic ? "አመራር" : "Leadership"}</Link>
              <Link href={localizedPath("/careers", amharic)}>{amharic ? "ሥራዎች" : "Careers"}</Link>
              <Link href={localizedPath("/technologies", amharic)}>{amharic ? "ቴክኖሎጂዎች" : "Technologies"}</Link>
            </nav>
            <nav aria-label={amharic ? "ያግኙን" : "Get in touch"}><h2>{amharic ? "ያግኙን" : "Get in Touch"}</h2>
              <Link href={localizedPath("/contact", amharic)}>{amharic ? "ያግኙን" : "Contact"}</Link>
              <Link href={amharic ? "/assistant?lang=am" : "/assistant"}>{amharic ? "የሾሊት ረዳት" : "Sholit Assistant"}</Link>
              <Link href={languageHref} hrefLang={amharic ? "en" : "am"} lang={amharic ? "en" : "am"}>{amharic ? "English" : "\u12a0\u121b\u122d\u129b"}</Link>
            </nav>
          </div>
        </footer>
    </>
  );
}
