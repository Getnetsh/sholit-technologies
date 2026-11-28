"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { linksForPath, navigationState } from "./navigation-links";

export function DesktopNavigation() {
  const path = usePathname();
  return (
    <nav className="desktop-navigation" aria-label="Main navigation">
      {linksForPath(path).map(([href, title]) => <Link key={href} href={href} aria-current={navigationState(path, href)}>{title}</Link>)}
    </nav>
  );
}
