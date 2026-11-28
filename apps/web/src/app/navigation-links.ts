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
  if (!amharic) return href;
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
