export const mainLinks = [
  ["/", "Home", "መነሻ"], ["/products", "Products", "ምርቶች"], ["/about", "About Us", "ስለ እኛ"], ["/services", "Services", "አገልግሎቶች"],
  ["/solutions", "Solutions", "መፍትሔዎች"], ["/projects", "Projects", "ፕሮጀክቶች"], ["/careers", "Careers", "የሥራ ዕድሎች"],
  ["/insights", "Blog", "ጽሑፎች"], ["/contact", "Contact", "ያግኙን"],
] as const;

export function isAmharicPath(path: string) {
  return path === "/am" || path.startsWith("/am/");
}

/** Prefix an English site path with /am when the visitor is browsing in Amharic. */
export function localizedHref(href: string, amharic: boolean) {
  if (!amharic || isAmharicPath(href)) return href;
  return href === "/" ? "/am" : `/am${href}`;
}

export function navigationState(path: string, href: string) {
  const amharic = isAmharicPath(path);
  const target = localizedHref(href, amharic);
  if (path === target) return "page";
  if (href !== "/" && path.startsWith(target + "/")) return "location";
  if (href === "/about" && path === localizedHref("/leadership", amharic)) return "location";
  return undefined;
}

/** Resolve language links only to supported public page families. */
export function languageDestination(path: string, amharic: boolean): string {
  const english = isAmharicPath(path)
    ? path.slice(3) || "/"
    : path;

  const normalized = english.replace(/\/+$/, "") || "/";

  const sharedPages = [
    "/",
    "/about",
    "/services",
    "/solutions",
    "/projects",
    "/careers",
    "/insights",
    "/contact",
    "/products",
    "/leadership",
    "/technologies",
    "/request-a-project",
    "/assistant",
  ];

  if (sharedPages.includes(normalized)) {
    return localizedHref(normalized, amharic);
  }

  if (/^\/(?:services|projects|careers|insights|products)\/[^/]+$/.test(normalized)) {
    return localizedHref(normalized, amharic);
  }

  if (/^\/products\/[^/]+\/coming-soon$/.test(normalized)) {
    return localizedHref(normalized, amharic);
  }

  // Product launches are shared redirect routes, not translated pages.
  if (/^\/products\/[^/]+\/launch$/.test(normalized)) {
    return localizedHref(normalized.replace(/\/launch$/, ""), amharic);
  }

  // Guides currently have no Amharic detail route.
  if (normalized.startsWith("/insights/guides/")) {
    return amharic ? "/am/insights" : normalized;
  }

  return amharic ? "/am" : "/";
}
