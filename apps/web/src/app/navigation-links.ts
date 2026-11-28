export const mainLinks = [
  ["/", "Home"], ["/products", "Products"], ["/about", "About Us"], ["/services", "Services"],
  ["/solutions", "Solutions"], ["/projects", "Projects"], ["/careers", "Careers"],
  ["/insights", "Blog"], ["/contact", "Contact"],
] as const;

export function navigationState(path: string, href: string) {
  if (path === href) return "page";
  if (href !== "/" && path.startsWith(href + "/")) return "location";
  if (href === "/about" && path === "/leadership") return "location";
  return undefined;
}
