// Shared helpers for admin server actions: readable API errors and image uploads.
import { apiRequest } from "../content-api";

function text(form: FormData, name: string): string {
  const raw = form.get(name);
  return typeof raw === "string" ? raw.trim() : "";
}

function optionalText(form: FormData, name: string): string | null {
  return text(form, name) || null;
}

// Turn an API error response into a short message an admin can act on.
export async function errorReason(response: Response): Promise<string> {
  try {
    const body = await response.json() as { detail?: unknown };
    if (typeof body.detail === "string") return body.detail.slice(0, 300);
    if (Array.isArray(body.detail)) {
      return body.detail.slice(0, 3).map((item: { loc?: unknown[]; msg?: string }) => {
        const field = Array.isArray(item.loc) ? String(item.loc[item.loc.length - 1]).replaceAll("_", " ") : "field";
        return `${field}: ${item.msg ?? "invalid value"}`;
      }).join("; ").slice(0, 300);
    }
  } catch {
    // Fall through to the generic message.
  }
  return `The change could not be saved (error ${response.status}).`;
}

export function lines(form: FormData, name: string): string[] {
  return text(form, name).split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
}

const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

/** Upload a chosen image and return its address, or the typed address when no file was chosen. */
export async function imageAddress(form: FormData, name: string, token: string): Promise<{ url: string | null } | { error: string }> {
  const file = form.get(`${name}_file`);
  if (!(file instanceof File) || file.size === 0) return { url: optionalText(form, `${name}_url`) };
  const label = name === "logo" ? "Icon" : "Picture";
  if (file.size > 5 * 1024 * 1024) return { error: `${label}: images must be 5 MB or smaller.` };
  if (!IMAGE_TYPES.has(file.type)) return { error: `${label}: upload a PNG, JPEG, WebP, or GIF image.` };
  const response = await apiRequest("/api/v1/admin/media", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": file.type },
    body: await file.arrayBuffer(),
  }, 20000);
  if (!response?.ok) return { error: `${label}: ${response ? await errorReason(response) : "the upload did not complete."}` };
  return { url: (await response.json() as { url: string }).url };
}

