"use client";

import { useState } from "react";
import { HomeIcon } from "./home-icon";

export function HomeTheme({ page = "home" }: { page?: "home" | "services" }) {
  const [active, setActive] = useState(false);

  function toggle() {
    const next = !active;
    document.documentElement.classList.toggle(page === "home" ? "mockup-light" : "services-light", next);
    setActive(next);
  }

  return <button className="mockup-theme" data-theme-for={page} type="button" onClick={toggle} aria-label={page === "home" ? "Light homepage theme" : "Light Services theme"} aria-pressed={active}><HomeIcon name="sun" /></button>;
}
