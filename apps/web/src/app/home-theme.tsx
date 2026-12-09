"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { isAmharicPath } from "./navigation-links";
import { HomeIcon } from "./home-icon";
import { applyThemePreference, preferenceEvent, readThemePreference, saveThemePreference, type ThemePreference } from "./site-preferences";

const nextPreference: Record<ThemePreference, ThemePreference> = { system: "light", light: "dark", dark: "system" };
const labels: Record<ThemePreference, string> = {
  system: "Theme: system preference. Activate to use light theme.",
  light: "Theme: light. Activate to use dark theme.",
  dark: "Theme: dark. Activate to follow system preference.",
};
const amLabels: Record<ThemePreference, string> = {
  system: "ገጽታ፦ የመሣሪያው ምርጫ። ወደ ብሩህ ገጽታ ለመቀየር ይጫኑ።",
  light: "ገጽታ፦ ብሩህ። ወደ ጨለማ ገጽታ ለመቀየር ይጫኑ።",
  dark: "ገጽታ፦ ጨለማ። የመሣሪያውን ምርጫ ለመከተል ይጫኑ።",
};

export function HomeTheme() {
  const am = isAmharicPath(usePathname() || "/");
  const text = am ? amLabels : labels;
  const [preference, setPreference] = useState<ThemePreference>("light");

  useEffect(() => {
    const sync = () => setPreference(readThemePreference());
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const current = readThemePreference();
    const frame = window.requestAnimationFrame(sync);
    applyThemePreference(current);
    window.addEventListener(preferenceEvent, sync);
    window.addEventListener("storage", sync);
    const onSystemChange = () => { if (readThemePreference() === "system") applyThemePreference("system"); };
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

  return <button className="mockup-theme site-theme-switch" type="button" onClick={cycle} aria-label={text[preference]} title={text[preference]}>
    <HomeIcon name={preference === "system" ? "screen" : preference === "light" ? "sun" : "moon"} /><span className="visually-hidden">{text[preference]}</span>
  </button>;
}
