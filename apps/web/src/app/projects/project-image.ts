import type { ContentEntry } from "../content-api";

export function projectImage(entry: Pick<ContentEntry, "slug" | "image_url">) {
  return entry.image_url ?? (entry.slug === "smart-commerce-platform" ? "/images/localized-commerce-concept.svg" : undefined);
}
