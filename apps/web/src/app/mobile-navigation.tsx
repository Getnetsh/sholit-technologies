"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { isAmharicPath, localizedHref, mainLinks, navigationState } from "./navigation-links";
import { HomeTheme } from "./home-theme";
import { LanguageSwitcher } from "./language-switcher";

export function MobileNavigation({ cta }: { cta: string | null }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  const am = isAmharicPath(path);
  function close() { if (menu.current) menu.current.open = false; }

  return (
    <details className="mobile-navigation" ref={menu} onKeyDown={(event) => {
      if (event.key === "Escape") {
        close();
        menu.current?.querySelector("summary")?.focus();
      }
    }}>
      <summary aria-label={am ? "ምናሌ" : "Menu"}><span /><span /><span /></summary>
      <nav aria-label={am ? "የሞባይል ማውጫ" : "Mobile navigation"}>
        {mainLinks.map(([href, title, amTitle]) => <Link href={localizedHref(href, am)} key={href} aria-current={navigationState(path, href)} onClick={close}>{am ? amTitle : title}</Link>)}
        <div className="mobile-utilities">
          <LanguageSwitcher onNavigate={close} />
          <HomeTheme />
        </div>
        {cta && <Link className="header-project" href={localizedHref("/request-a-project", am)} onClick={close}>{cta}</Link>}
      </nav>
    </details>
  );
}
