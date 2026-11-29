import "server-only";

import { cache } from "react";
import { copySections, resolveCopy, type CopyOverride, type Locale } from "./site-copy";

export const SITE_COPY_TAG = "site-blocks";

export const loadOverrides = cache(async (): Promise<Map<string, CopyOverride>> => {
  try {
    const response = await fetch(new URL("/api/v1/site-blocks", process.env.SHOLIT_API_URL ?? "http://localhost:8000"), {
      next: { revalidate: 300, tags: [SITE_COPY_TAG] },
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return new Map();
    const { items } = await response.json() as { items: CopyOverride[] };
    return new Map(items.map((item) => [item.key, item]));
  } catch {
    // The site still renders its shipped text when the API is unreachable.
    return new Map();
  }
});

export type CopyLookup = (key: string) => string | null;

/** Returns a lookup for one locale: the staff override, the shipped default, or null when hidden. */
export async function siteCopy(locale: Locale): Promise<CopyLookup> {
  const overrides = await loadOverrides();
  return (key: string) => resolveCopy(overrides, key, locale);
}

/** Resolved header and footer text in both languages, for the client-side site shell. */
export async function shellCopy(): Promise<Record<Locale, Record<string, string | null>>> {
  const overrides = await loadOverrides();
  const keys = copySections.find((section) => section.id === "header-footer")!.blocks.map((block) => block.key);
  const build = (locale: Locale) => Object.fromEntries(keys.map((key) => [key, resolveCopy(overrides, key, locale)]));
  return { en: build("en"), am: build("am") };
}
