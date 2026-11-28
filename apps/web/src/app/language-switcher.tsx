"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function LanguageSwitcher() {
  const pathname = usePathname() || "/";
  const isAmharic = pathname === "/am" || pathname.startsWith("/am/");
  useEffect(() => { document.documentElement.lang = isAmharic ? "am" : "en"; }, [isAmharic]);
  const englishPath = isAmharic ? pathname.replace(/^\/am(?=\/|$)/, "") || "/" : pathname;
  const amharicPath = isAmharic ? pathname : pathname === "/" ? "/am" : `/am${pathname}`;
  return <details className="header-languages">
    <summary aria-label={isAmharic ? "ቋንቋ ይምረጡ" : "Choose language"}>{isAmharic ? "አማ" : "EN"} <span className="mockup-chevron" aria-hidden="true" /></summary>
    <div><Link href={englishPath} hrefLang="en" lang="en">English</Link><Link href={amharicPath} hrefLang="am" lang="am">አማርኛ</Link></div>
  </details>;
}
