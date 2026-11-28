import { guides } from "./insights/guides";
import type { MetadataRoute } from "next";
import { services } from "./services";
import { siteUrl } from "./site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteUrl();
  if (!origin) return [];
  const pages = [
    "/", "/am", "/about", "/leadership", "/services", "/solutions", "/projects",
    "/technologies", "/insights", "/careers", "/contact", "/request-a-project", "/assistant",
    ...guides.map(({ slug }) => `/insights/guides/${slug}`),
    ...services.map(({ slug }) => `/services/${slug}`),
  ];
  return pages.map((page) => ({ url: new URL(page, origin).href }));
}
