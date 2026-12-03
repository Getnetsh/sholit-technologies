"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { saveLanguagePreference } from "./site-preferences";
import { languageDestination } from "./navigation-links";
import { HomeIcon } from "./home-icon";

export function LanguageSwitcher({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname() || "/";
  const isAmharic = pathname === "/am" || pathname.startsWith("/am/");
  useEffect(() => {
    const language = isAmharic ? "am" : "en";
    document.documentElement.lang = language;
    saveLanguagePreference(language);
  }, [isAmharic]);
  const englishPath = languageDestination(pathname, false);
  const amharicPath = languageDestination(pathname, true);
  return <details className="header-languages">
    <summary aria-label={isAmharic ? "ቋንቋ ይምረጡ" : "Choose language"}>
      <HomeIcon name="globe" />
      <span className="header-language-label">{isAmharic ? "ቋንቋ" : "Language"}</span>
      <span className="header-language-code">{isAmharic ? "አማ" : "EN"}</span>
      <span className="mockup-chevron" aria-hidden="true" />
    </summary>
    <div>
      <Link href={englishPath} hrefLang="en" lang="en" onClick={onNavigate}><span>EN</span><strong>English</strong></Link>
      <Link href={amharicPath} hrefLang="am" lang="am" onClick={onNavigate}><span>አማ</span><strong>አማርኛ</strong></Link>
    </div>
  </details>;
}
