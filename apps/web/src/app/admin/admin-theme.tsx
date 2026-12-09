"use client";

import { useEffect, useState } from "react";

type Theme = "light" | "dark";

const storageKey = "sholit-admin-theme";

export default function AdminTheme() {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem(storageKey);

        if (saved === "dark" || saved === "light") {
          setTheme(saved);
        } else {
          setTheme(
            window.matchMedia("(prefers-color-scheme: dark)").matches
              ? "dark"
              : "light"
          );
        }
      } catch {
        setTheme("light");
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const root = document.querySelector(".enterprise-admin-root");

    root?.setAttribute("data-admin-theme", theme);
  }, [theme]);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";

    setTheme(next);

    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // Theme remains available without persistent storage.
    }
  }

  return (
    <button
      type="button"
      className="sholit-admin-theme-toggle"
      aria-label={
        theme === "dark"
          ? "Switch to light mode"
          : "Switch to dark mode"
      }
      title={
        theme === "dark"
          ? "Light mode"
          : "Dark mode"
      }
      onClick={toggleTheme}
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
        {theme === "dark" ? (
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
