"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { mainLinks, navigationState } from "./navigation-links";
import { HomeTheme } from "./home-theme";

export function MobileNavigation() {
  const menu = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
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
        {mainLinks.map(([href, title]) => <Link href={href} key={href} aria-current={navigationState(path, href)} onClick={close}>{title}</Link>)}
        <div className="mobile-utilities">
          <Link href={path === "/am" ? "/" : "/am"} lang={path === "/am" ? "en" : "am"} onClick={close}>{path === "/am" ? "English" : "\u12a0\u121b\u122d\u129b"}</Link>
          <HomeTheme />
        </div>
        <Link className="header-project" href="/request-a-project" onClick={close}>Request a Project</Link>
      </nav>
    </details>
  );
}
