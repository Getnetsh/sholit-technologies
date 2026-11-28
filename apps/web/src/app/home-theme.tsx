"use client";

import { useEffect, useSyncExternalStore } from "react";
import { HomeIcon } from "./home-icon";

const themeClasses = ["site-light", "mockup-light", "services-light"];
const themeEvent = "sholit-theme-change";

function applyTheme(light: boolean) {
  for (const themeClass of themeClasses) {
    document.documentElement.classList.toggle(themeClass, light);
  }
  window.dispatchEvent(new Event(themeEvent));
}

function subscribe(callback: () => void) {
  window.addEventListener(themeEvent, callback);
  return () => window.removeEventListener(themeEvent, callback);
}

function getLightTheme() {
  return document.documentElement.classList.contains("site-light");
}

export function HomeTheme() {
  const light = useSyncExternalStore(subscribe, getLightTheme, () => false);

  useEffect(() => {
    try {
      applyTheme(window.localStorage.getItem("sholit-theme") === "light");
    } catch {
      // Keep the default when browser storage is unavailable.
    }
  }, []);

  function toggle() {
    const next = !getLightTheme();
    applyTheme(next);
    try {
      window.localStorage.setItem("sholit-theme", next ? "light" : "navy");
    } catch {
      // The theme remains active for the current visit.
    }
  }

  return <button className="mockup-theme site-theme-switch" type="button" onClick={toggle} aria-label="Toggle light theme" aria-pressed={light}><HomeIcon name="sun" /></button>;
}
