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
};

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
