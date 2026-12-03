"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { HomeTheme } from "./home-theme";
import { LanguageSwitcher } from "./language-switcher";
import { HomeIcon } from "./home-icon";
import BrandMark from "./brand-mark";
import { MobileNavigation } from "./mobile-navigation";
import { DesktopNavigation } from "./desktop-navigation";
import { isAmharicPath, localizedHref, languageDestination } from "./navigation-links";
import { sholitContact } from "./site-contact";
import { applyThemePreference, readThemePreference } from "./site-preferences";

export default function PublicSiteShell({
  children,
  copy,
}: {
  children: ReactNode;
  copy: Record<"en" | "am", Record<string, string | null>>;
}) {
  const pathname = usePathname();

  useEffect(() => {
    applyThemePreference(readThemePreference());
    const updateDevice = () => {
      const width = window.innerWidth;
      const device = width <= 640 ? "mobile" : width <= 1024 ? "tablet" : "desktop";
      document.documentElement.dataset.device = device;
      document.documentElement.dataset.pointer = window.matchMedia("(pointer: coarse)").matches ? "touch" : "mouse";
    };
    updateDevice();
    window.addEventListener("resize", updateDevice);
    return () => window.removeEventListener("resize", updateDevice);
  }, []);

  const isAdmin =
    pathname === "/admin" ||
    pathname.startsWith("/admin/");



  if (isAdmin) {
    return (
      <div className="enterprise-admin-root">
        {children}
      </div>
    );
  }

  const am = isAmharicPath(pathname);
  const href = (path: string) => localizedHref(path, am);
  const t = (english: string, amharic: string) => am ? amharic : english;
  const text = copy[am ? "am" : "en"];

  return (
    <>
        <header className="site-header" lang={am ? "am" : "en"}>
          <div className="shell header-inner d-flex align-items-center">
            <Link className="wordmark" href={href("/")} aria-label={t("Sholit Technologies PLC home", "የሾሊት ቴክኖሎጂስ መነሻ ገጽ")}>
              <BrandMark />
              <span>Sholit<span className="brand-detail">Technologies PLC</span>{text["header.tagline"] && <span className="brand-tagline">{text["header.tagline"]}</span>}</span>
            </Link>
            <DesktopNavigation />
            <div className="header-actions">
              <details className="services-header-search">
                <summary aria-label={t("Search services", "አገልግሎቶችን ይፈልጉ")}><HomeIcon name="search" /></summary>
                <form action={`${href("/services")}#services-list-title`} method="get">
                  <label htmlFor="service-query">{t("Search services", "አገልግሎቶችን ይፈልጉ")}</label>
                  <div><input id="service-query" name="q" type="search" required maxLength={80} /><button type="submit">{t("Search", "ፈልግ")}</button></div>
                </form>
              </details>
              <LanguageSwitcher />
              <HomeTheme />
              {text["header.cta"] && <Link className="header-project" href={href("/request-a-project")}>{text["header.cta"]} <span aria-hidden="true">{"\u2192"}</span></Link>}
            </div>
            <MobileNavigation cta={text["header.cta"] ?? null} />
          </div>
        </header>
        {children}
        <footer className="site-footer" lang={am ? "am" : "en"}>
          <div className="shell footer-directory">
            <div className="footer-brand">
              <Link href={href("/")}>{text["footer.name"] ?? "Sholit Technologies PLC"}</Link>
              {text["footer.description"] && <p>{text["footer.description"]}</p>}
              {text["header.cta"] && <Link className="header-project" href={href("/request-a-project")}>{text["header.cta"]} <span aria-hidden="true">{"\u2192"}</span></Link>}
            </div>
            <nav aria-label={t("Explore Sholit services", "የሾሊት አገልግሎቶችን ያስሱ")}>{text["footer.explore"] && <h2>{text["footer.explore"]}</h2>}
              <Link href={href("/services")}>{t("Services", "አገልግሎቶች")}</Link><Link href={href("/solutions")}>{t("Solutions", "መፍትሔዎች")}</Link>
              <Link href={href("/projects")}>{t("Projects", "ፕሮጀክቶች")}</Link><Link href={href("/insights")}>{t("Blog & Insights", "ጽሑፎችና ማስተዋሎች")}</Link>
            </nav>
            <nav aria-label={t("Company links", "የድርጅቱ አገናኞች")}>{text["footer.company"] && <h2>{text["footer.company"]}</h2>}
              <Link href={href("/about")}>{t("About Us", "ስለ እኛ")}</Link><Link href={href("/leadership")}>{t("Leadership", "አመራር")}</Link>
              <Link href={href("/careers")}>{t("Careers", "የሥራ ዕድሎች")}</Link><Link href={href("/technologies")}>{t("Technologies", "ቴክኖሎጂዎች")}</Link>
            </nav>
            <nav aria-label={t("Get in touch", "ያግኙን")}>{text["footer.contact"] && <h2>{text["footer.contact"]}</h2>}
              <Link href={href("/contact")}>{t("Contact", "መገናኛ")}</Link><Link href={am ? "/assistant?lang=am" : "/assistant"}>{t("Sholit Assistant", "የሾሊት ረዳት")}</Link>
              <a href={`mailto:${sholitContact.email}`}>{sholitContact.email}</a>
              <div className="footer-offices" aria-label={t("Headquarters", "ዋና ቢሮዎች")}>
                <span><strong>HQ</strong> USA &amp; Europe</span>
              </div>
              {am && <Link href={languageDestination(pathname, false)} hrefLang="en" lang="en">English</Link>}
            </nav>
          </div>
        </footer>
    </>
  );
}
