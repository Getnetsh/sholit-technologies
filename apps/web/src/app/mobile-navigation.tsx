"use client";

import Link from "next/link";
import { useRef } from "react";

const links = [
  ["/", "Home"], ["/about", "About Us"], ["/services", "Services"],
  ["/solutions", "Solutions"], ["/projects", "Projects"], ["/careers", "Careers"],
  ["/insights", "Blog"], ["/contact", "Contact"], ["/am", "አማርኛ"],
];

export function MobileNavigation() {
  const menu = useRef<HTMLDetailsElement>(null);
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
        {links.map(([href, title]) => <Link href={href} key={href} onClick={close}>{title}</Link>)}
        <Link className="header-project" href="/request-a-project" onClick={close}>Request a Project</Link>
      </nav>
    </details>
  );
}
