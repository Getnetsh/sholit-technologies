import "server-only";

export const contentKinds = ["projects", "insights", "careers"] as const;
export type ContentKind = typeof contentKinds[number];

export type ContentEntry = {
  slug: string;
  title: string;
  summary: string;
  body: string;
  title_am?: string | null;
  summary_am?: string | null;
  body_am?: string | null;
  published: boolean;
  job_location?: string | null;
  job_location_am?: string | null;
  employment_type?: "full_time" | "part_time" | "contract" | "internship" | null;
  workplace_type?: "on_site" | "hybrid" | "remote" | null;
  expires_on?: string | null;
  // Card fields (used by project cards).
  card_label?: string | null;
  card_label_am?: string | null;
  section?: "case_study" | "concept" | null;
  categories?: string[] | null;
  technologies?: string[] | null;
  icon?: string | null;
  card_color?: string | null;
  card_background?: string | null;
  image_url?: string | null;
  link_url?: string | null;
  link_label?: string | null;
  link_label_am?: string | null;
  sort_order?: number;
};

export const projectCategories = [
  ["web", "Web Application", "screen"], ["mobile", "Mobile App", "phone"], ["enterprise", "Enterprise System", "layers"],
  ["ai-data", "AI & Data", "chip"], ["cloud", "Cloud & DevOps", "cloud"], ["platform", "Platform", "grid"],
] as const;
export const cardIcons = ["code", "chip", "cloud", "shield", "data", "layers", "support", "pen", "vision", "rocket", "eye", "team", "globe", "bulb", "lock", "growth", "home", "bolt", "search", "message", "mail", "pin", "phone", "clock", "send", "grid", "screen", "calendar", "bus", "heart", "cart", "book"] as const;
export const cardColors = [["ocean", "Ocean blue"], ["sky", "Sky blue"], ["violet", "Violet"], ["teal", "Teal"], ["indigo", "Indigo"], ["orchid", "Orchid"]] as const;

export type ContentPage = { items: ContentEntry[]; has_next_page: boolean };

export function isContentKind(value: string): value is ContentKind {
  return contentKinds.some((kind) => kind === value);
}

export function parsePage(value: string | string[] | undefined) {
  const page = typeof value === "string" ? Number(value) : 1;
  return Number.isInteger(page) && page >= 1 && page <= 10000 ? page : 1;
}

export async function apiRequest(path: string, init: RequestInit = {}, timeout = 6000) {
  try {
    return await fetch(new URL(path, process.env.SHOLIT_API_URL ?? "http://localhost:8000"), {
      ...init,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    return null;
  }
}
