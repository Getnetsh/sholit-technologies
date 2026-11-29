export type ThemePreference = "system" | "light" | "dark";
export type LanguagePreference = "en" | "am";

const themeKey = "sholit-theme-preference-v2";
const languageKey = "sholit-language";
export const preferenceEvent = "sholit-preferences-change";

function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") return;
  const prefix = `${name}=`;
  return document.cookie.split("; ").find((cookie) => cookie.startsWith(prefix))?.slice(prefix.length);
}

function setSharedCookie(name: string, value: string) {
  const domain = location.hostname === "localhost" || location.hostname.endsWith(".localhost") ? "" : "; Domain=sholit.com";
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${domain}${secure}`;
}

export function readThemePreference(): ThemePreference {
  const value = readCookie(themeKey) ?? (() => {
    try { return localStorage.getItem(themeKey) ?? undefined; } catch { return undefined; }
  })();
  return value === "light" || value === "dark" || value === "system" ? value : "system";
}

export function readLanguagePreference(): LanguagePreference {
  const value = readCookie(languageKey) ?? (() => {
    try { return localStorage.getItem(languageKey) ?? undefined; } catch { return undefined; }
  })();
  return value === "am" ? "am" : "en";
}

export function applyThemePreference(preference: ThemePreference) {
  const light = preference === "light" || (preference === "system" && window.matchMedia("(prefers-color-scheme: light)").matches);
  for (const themeClass of ["site-light", "mockup-light", "services-light"]) {
    document.documentElement.classList.toggle(themeClass, light);
  }
  document.documentElement.dataset.sholitTheme = light ? "light" : "dark";
  window.dispatchEvent(new Event(preferenceEvent));
}

export function saveThemePreference(preference: ThemePreference) {
  setSharedCookie(themeKey, preference);
  try { localStorage.setItem(themeKey, preference); } catch { /* The shared cookie still persists the preference. */ }
  applyThemePreference(preference);
}

export function saveLanguagePreference(preference: LanguagePreference) {
  setSharedCookie(languageKey, preference);
  try { localStorage.setItem(languageKey, preference); } catch { /* The shared cookie still persists the preference. */ }
  document.documentElement.dataset.sholitLanguage = preference;
  window.dispatchEvent(new Event(preferenceEvent));
}
