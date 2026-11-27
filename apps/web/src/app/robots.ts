import type { MetadataRoute } from "next";
import { siteUrl } from "./site-url";

export default function robots(): MetadataRoute.Robots {
  const origin = siteUrl();
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/admin" },
    ...(origin ? { sitemap: new URL("/sitemap.xml", origin).href } : {}),
  };
}
