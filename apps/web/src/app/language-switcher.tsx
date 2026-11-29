"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { saveLanguagePreference } from "./site-preferences";
import { languageDestination } from "./navigation-links";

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
    <summary aria-label={isAmharic ? "ቋንቋ ይምረጡ" : "Choose language"}>{isAmharic ? "አማ" : "EN"} <span className="mockup-chevron" aria-hidden="true" /></summary>
    <div><Link href={englishPath} hrefLang="en" lang="en" onClick={onNavigate}>English</Link><Link href={amharicPath} hrefLang="am" lang="am" onClick={onNavigate}>አማርኛ</Link></div>
  </details>;
}
