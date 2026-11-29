"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest } from "../../content-api";

function value(form: FormData, name: string): string {
  const raw = form.get(name);
  return typeof raw === "string" ? raw.trim() : "";
}

function optional(form: FormData, name: string): string | null {
  return value(form, name) || null;
}

function safeSlug(slug: string): boolean {
  return slug.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

// Turn an API error response into a short message an admin can act on.
async function errorReason(response: Response): Promise<string> {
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
  return `The product could not be saved (error ${response.status}).`;
}

function lines(form: FormData, name: string): string[] {
  return value(form, name).split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
}

const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

/** Upload a chosen image and return its address, or the typed address when no file was chosen. */
async function imageAddress(form: FormData, name: "logo" | "image", token: string): Promise<{ url: string | null } | { error: string }> {
  const file = form.get(`${name}_file`);
  if (!(file instanceof File) || file.size === 0) return { url: optional(form, `${name}_url`) };
  const label = name === "logo" ? "Icon" : "Card picture";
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

export async function saveProduct(form: FormData) {
  const slug = value(form, "slug");
  if (!safeSlug(slug)) redirect("/admin/products?error=slug");
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const parsedOrder = Number(value(form, "sort_order"));
  const sortOrder = Number.isInteger(parsedOrder) && parsedOrder >= 0 && parsedOrder <= 100000 ? parsedOrder : 0;
  const availability = value(form, "availability");
  const logo = await imageAddress(form, "logo", token);
  if ("error" in logo) redirect(`/admin/products?error=save&reason=${encodeURIComponent(logo.error)}`);
  const image = await imageAddress(form, "image", token);
  if ("error" in image) redirect(`/admin/products?error=save&reason=${encodeURIComponent(image.error)}`);
  const response = await apiRequest(`/api/v1/admin/products/${slug}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: value(form, "name"),
      sholit_domain: value(form, "sholit_domain").toLowerCase(),
      destination_url: optional(form, "destination_url"),
      category: optional(form, "category"),
      tagline: optional(form, "tagline"),
      description: optional(form, "description"),
      audience: optional(form, "audience"),
      benefits: lines(form, "benefits"),
      category_am: optional(form, "category_am"),
      tagline_am: optional(form, "tagline_am"),
      description_am: optional(form, "description_am"),
      benefits_am: lines(form, "benefits_am"),
      cta_label: optional(form, "cta_label"),
      cta_label_am: optional(form, "cta_label_am"),
      card_background: form.get("card_background_default") === "on" ? null : optional(form, "card_background"),
      logo_url: logo.url,
      logo_alt: optional(form, "logo_alt"),
      image_url: image.url,
      image_alt: optional(form, "image_alt"),
      availability: availability || null,
      external_enabled: form.get("external_enabled") === "on",
      landing_page_available: form.get("landing_page_available") === "on",
      verified: form.get("verified") === "on",
      published: form.get("published") === "on",
      sort_order: sortOrder,
    }),
  });
  if (response?.ok) redirect(`/admin/products?saved=${encodeURIComponent(slug)}`);
  if (response?.status === 403) redirect("/admin/products?error=permissions");
  const reason = response ? await errorReason(response) : "The product service did not respond. Try again.";
  redirect(`/admin/products?error=save&reason=${encodeURIComponent(reason)}`);
}

export async function deleteProduct(form: FormData) {
  const slug = value(form, "slug");
  if (!safeSlug(slug)) redirect("/admin/products?error=slug");
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const response = await apiRequest(`/api/v1/admin/products/${slug}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  redirect(`/admin/products?${response?.ok ? `deleted=${encodeURIComponent(slug)}` : "error=delete"}`);
}

export async function setProductArchiveState(form: FormData) {
  const slug = value(form, "slug");
  const action = value(form, "archive_action");
  if (!safeSlug(slug) || !["archive", "restore"].includes(action)) redirect("/admin/products?error=archive");
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const response = await apiRequest(`/api/v1/admin/products/${slug}/${action}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  redirect(`/admin/products?${response?.ok ? `${action === "archive" ? "archived" : "restored"}=${encodeURIComponent(slug)}` : "error=archive"}`);
}
