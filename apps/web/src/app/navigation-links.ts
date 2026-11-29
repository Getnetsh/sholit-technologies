export const mainLinks = [
  ["/", "Home"], ["/products", "Products"], ["/about", "About Us"], ["/services", "Services"],
  ["/solutions", "Solutions"], ["/projects", "Projects"], ["/careers", "Careers"],
  ["/insights", "Blog"], ["/contact", "Contact"],
] as const;

const amharicMainLinks = [
  ["/am", "መነሻ"], ["/am/products", "\u121d\u122d\u1276\u127d"], ["/am/about", "ስለ እኛ"], ["/am/services", "አገልግሎቶች"],
  ["/am/solutions", "መፍትሔዎች"], ["/am/projects", "ፕሮጀክቶች"], ["/am/careers", "ሥራዎች"],
  ["/am/insights", "ጽሑፎች"], ["/am/contact", "ያግኙን"],
] as const;

export function isAmharicPath(path: string) {
  return path === "/am" || path.startsWith("/am/");
}

export function localizedPath(path: string, amharic: boolean) {
  if (!amharic || path === "/am" || path.startsWith("/am/")) return path;
  return path === "/" ? "/am" : `/am${path}`;
}

export function languageSwitchPath(path: string) {
  return isAmharicPath(path) ? path.slice(3) || "/" : localizedPath(path, true);
}

export function linksForPath(path: string) {
  return isAmharicPath(path) ? amharicMainLinks : mainLinks;
}

export function navigationState(path: string, href: string) {
  if (path === href) return "page";
  if (href === "/" || href === "/am") return undefined;
  if (href !== "/" && path.startsWith(href + "/")) return "location";
  if (href === "/about" && path === "/leadership") return "location";
  return undefined;
}
