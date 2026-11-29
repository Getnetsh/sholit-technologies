"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isAmharicPath, localizedHref, mainLinks, navigationState } from "./navigation-links";

export function DesktopNavigation() {
  const path = usePathname();
  const am = isAmharicPath(path);
  return (
    <nav className="desktop-navigation" aria-label={am ? "ዋና ማውጫ" : "Main navigation"}>
      {mainLinks.map(([href, title, amTitle]) => <Link key={href} href={localizedHref(href, am)} aria-current={navigationState(path, href)}>{am ? amTitle : title}</Link>)}
    </nav>
  );
}
