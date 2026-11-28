"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { languageSwitchPath, isAmharicPath, linksForPath, navigationState } from "./navigation-links";
import { HomeTheme } from "./home-theme";

export function MobileNavigation() {
  const menu = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  const amharic = isAmharicPath(path);
  function close() { if (menu.current) menu.current.open = false; }

  return (
    <details className="mobile-navigation" ref={menu} onKeyDown={(event) => {
      if (event.key === "Escape") {
        close();
        menu.current?.querySelector("summary")?.focus();
      }
    }}>
      <summary aria-label="Menu"><span /><span /><span /></summary>
      <nav aria-label="Mobile navigation">
        {linksForPath(path).map(([href, title]) => <Link href={href} key={href} aria-current={navigationState(path, href)} onClick={close}>{title}</Link>)}
        <div className="mobile-utilities">
          <Link href={languageSwitchPath(path)} lang={amharic ? "en" : "am"} onClick={close}>{amharic ? "English" : "\u12a0\u121b\u122d\u129b"}</Link>
          <HomeTheme />
        </div>
        <Link className="header-project" href={amharic ? "/am/request-a-project" : "/request-a-project"} onClick={close}>
          {amharic ? "ፕሮጀክት ይጀምሩ" : "Request a Project"}
        </Link>
      </nav>
    </details>
  );
}
