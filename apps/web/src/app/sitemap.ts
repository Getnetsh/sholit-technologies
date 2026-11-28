import type { MetadataRoute } from "next";
import { guides } from "./insights/guides";
import { apiRequest, contentKinds } from "./content-api";
import type { ContentEntry, ContentPage } from "./content-api";
import { services } from "./services";
import { siteUrl } from "./site-url";

export const dynamic = "force-dynamic";

async function publishedContentPaths(): Promise<{ english: string[]; amharic: string[] }> {
  const english: string[] = [];
  const amharic: string[] = [];
  for (const kind of contentKinds) {
    for (let page = 1; page <= 50; page += 1) {
      const response = await apiRequest(`/api/v1/content/${kind}?page=${page}`, {}, 4000);
      if (!response?.ok) break;
      const result = await response.json() as ContentPage;
      for (const entry of result.items as ContentEntry[]) {
        english.push(`/${kind}/${entry.slug}`);
        if (entry.title_am && entry.summary_am && entry.body_am) amharic.push(`/am/${kind}/${entry.slug}`);
      }
      if (!result.has_next_page) break;
    }
  }
  return { english, amharic };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteUrl();
  if (!origin) return [];
  const contentPaths = await publishedContentPaths();
  const pages = [
    "/", "/products", "/about", "/leadership", "/services", "/solutions", "/projects", "/technologies", "/insights", "/careers", "/contact", "/request-a-project", "/assistant",
    ...guides.map(({ slug }) => `/insights/guides/${slug}`),
    ...services.map(({ slug }) => `/services/${slug}`),
    ...contentPaths.english,
    "/am", "/am/about", "/am/services", "/am/solutions", "/am/leadership", "/am/technologies", "/am/projects", "/am/insights", "/am/careers", "/am/contact", "/am/request-a-project", "/am/assistant",
    ...services.map(({ slug }) => `/am/services/${slug}`),
    ...contentPaths.amharic,
  ];
  return pages.map((page) => ({ url: new URL(page, origin).href }));
}
