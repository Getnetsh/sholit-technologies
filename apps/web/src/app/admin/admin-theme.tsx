"use client";

import { useEffect, useState } from "react";
import {
  applyThemePreference,
  preferenceEvent,
  readThemePreference,
  saveThemePreference,
  type ThemePreference,
} from "../site-preferences";

// Admin pages share the public site's theme preference, so a choice made on either side applies to both.
const nextPreference: Record<ThemePreference, ThemePreference> = { system: "light", light: "dark", dark: "system" };
const labels: Record<ThemePreference, string> = {
  system: "Theme: system preference. Switch to light theme.",
  light: "Theme: light. Switch to dark theme.",
  dark: "Theme: dark. Switch to system preference.",
};

export default function AdminTheme({ className = "" }: { className?: string }) {
  const [preference, setPreference] = useState<ThemePreference>("light");

  useEffect(() => {
    const sync = () => setPreference(readThemePreference());
    const frame = window.requestAnimationFrame(sync);
    applyThemePreference(readThemePreference());
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const onSystemChange = () => { if (readThemePreference() === "system") applyThemePreference("system"); };
    window.addEventListener(preferenceEvent, sync);
    window.addEventListener("storage", sync);
    media.addEventListener("change", onSystemChange);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener(preferenceEvent, sync);
      window.removeEventListener("storage", sync);
      media.removeEventListener("change", onSystemChange);
    };
  }, []);

  function cycle() {
    const next = nextPreference[preference];
    setPreference(next);
    saveThemePreference(next);
  }

  return (
    <button
      type="button"
      className={`sholit-admin-theme-toggle ${className}`.trim()}
      aria-label={labels[preference]}
      title={labels[preference]}
      onClick={cycle}
    >
      <svg
        width="19"
        height="19"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {preference === "system" ? (
          <>
            <rect x="3" y="4" width="18" height="12" rx="2" />
            <path d="M8 20h8M12 16v4" />
          </>
        ) : preference === "light" ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
            <path d="m5 5 1.5 1.5m11 11L19 19" />
            <path d="m5 19 1.5-1.5m11-11L19 5" />
          </>
        ) : (
          <path d="M20.5 14.5A9 9 0 0 1 9.5 3.5a9 9 0 1 0 11 11Z" />
        )}
      </svg>
    </button>
  );
}
