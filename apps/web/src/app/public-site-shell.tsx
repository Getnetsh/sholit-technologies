"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import Link from "next/link";
import { HomeTheme } from "./home-theme";
import { LanguageSwitcher } from "./language-switcher";
import { HomeIcon } from "./home-icon";
import { MobileNavigation } from "./mobile-navigation";
import { DesktopNavigation } from "./desktop-navigation";
import { isAmharicPath, localizedHref } from "./navigation-links";

export default function PublicSiteShell({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();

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

  return (
    <>
        <header className="site-header" lang={am ? "am" : "en"}>
          <div className="shell header-inner">
            <Link className="wordmark" href={href("/")} aria-label={t("Sholit Technologies PLC home", "የሾሊት ቴክኖሎጂስ መነሻ ገጽ")}>
              <span className="brand-mark" aria-hidden="true">S</span>
              <span>Sholit<span className="brand-detail">Technologies PLC</span><span className="brand-tagline">{t("Engineering the Digital Future.", "የዲጂታል ወደፊትን እንገነባለን።")}</span></span>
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
              <Link className="header-project" href={href("/request-a-project")}>{t("Request a Project", "ፕሮጀክት ይጠይቁ")} <span aria-hidden="true">{"\u2192"}</span></Link>
            </div>
            <MobileNavigation />
          </div>
        </header>
        {children}
        <footer className="site-footer" lang={am ? "am" : "en"}>
          <div className="shell footer-directory">
            <div className="footer-brand">
              <Link href={href("/")}>{t("Sholit Technologies PLC", "ሾሊት ቴክኖሎጂስ ኃ.የተ.የግ.ማ.")}</Link>
              <p>{t("Software engineering, AI, and secure digital platforms.", "የሶፍትዌር ምህንድስና፣ የሰው ሰራሽ አስተውሎት እና ደህንነታቸው የተጠበቀ ዲጂታል መድረኮች።")}</p>
              <Link className="header-project" href={href("/request-a-project")}>{t("Request a Project", "ፕሮጀክት ይጠይቁ")} <span aria-hidden="true">{"\u2192"}</span></Link>
            </div>
            <nav aria-label={t("Explore Sholit services", "የሾሊት አገልግሎቶችን ያስሱ")}><h2>{t("Explore", "ያስሱ")}</h2>
              <Link href={href("/products")}>{t("Products", "ምርቶች")}</Link><Link href={href("/services")}>{t("Services", "አገልግሎቶች")}</Link><Link href={href("/solutions")}>{t("Solutions", "መፍትሔዎች")}</Link>
              <Link href={href("/projects")}>{t("Projects", "ፕሮጀክቶች")}</Link><Link href={href("/insights")}>{t("Blog & Insights", "ጽሑፎችና ማስተዋሎች")}</Link>
            </nav>
            <nav aria-label={t("Company links", "የድርጅቱ አገናኞች")}><h2>{t("Company", "ድርጅቱ")}</h2>
              <Link href={href("/about")}>{t("About Us", "ስለ እኛ")}</Link><Link href={href("/leadership")}>{t("Leadership", "አመራር")}</Link>
              <Link href={href("/careers")}>{t("Careers", "የሥራ ዕድሎች")}</Link><Link href={href("/technologies")}>{t("Technologies", "ቴክኖሎጂዎች")}</Link>
            </nav>
            <nav aria-label={t("Get in touch", "ያግኙን")}><h2>{t("Get in Touch", "ያግኙን")}</h2>
              <Link href={href("/contact")}>{t("Contact", "መገናኛ")}</Link><Link href={href("/assistant")}>{t("Sholit Assistant", "የሾሊት ረዳት")}</Link>
              {am
                ? <Link href={pathname.replace(/^\/am(?=\/|$)/, "") || "/"} hrefLang="en" lang="en">English</Link>
                : <Link href={pathname === "/" ? "/am" : `/am${pathname}`} hrefLang="am" lang="am">{"\u12a0\u121b\u122d\u129b"}</Link>}
            </nav>
          </div>
        </footer>
    </>
  );
}
