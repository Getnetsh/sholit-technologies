"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { isAmharicPath, localizedHref, mainLinks, navigationState } from "./navigation-links";
import { HomeTheme } from "./home-theme";
import { LanguageSwitcher } from "./language-switcher";
import { HomeIcon } from "./home-icon";

export function MobileNavigation({ cta }: { cta: string | null }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  const am = isAmharicPath(path);
  function close() { if (menu.current) menu.current.open = false; }

  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      if (event.target instanceof Node && menu.current && !menu.current.contains(event.target)) {
        menu.current.open = false;
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, []);

  return (
    <>
      <details className="mobile-navigation" ref={menu} onKeyDown={(event) => {
      if (event.key === "Escape") {
        close();
        menu.current?.querySelector("summary")?.focus();
      }
    }}>
      <summary aria-label={am ? "ምናሌ" : "Menu"}>
        <HomeIcon name="globe" />
        <strong className="mobile-menu-language">{am ? "አማ" : "EN"}</strong>
        <span className="mobile-menu-bars"><i /><i /><i /></span>
      </summary>
      <nav aria-label={am ? "የሞባይል ማውጫ" : "Mobile navigation"}>
        <div className="mobile-utilities">
          <LanguageSwitcher />
          <HomeTheme />
        </div>
        {mainLinks.map(([href, title, amTitle]) => <Link href={localizedHref(href, am)} key={href} aria-current={navigationState(path, href)} onClick={close}>{am ? amTitle : title}</Link>)}
        {cta && <Link className="header-project" href={localizedHref("/request-a-project", am)} onClick={close}>{cta}</Link>}
      </nav>
      </details>
    </>
  );
}
