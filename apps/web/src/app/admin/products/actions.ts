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

export async function saveProduct(form: FormData) {
  const slug = value(form, "slug");
  if (!safeSlug(slug)) redirect("/admin/products?error=slug");
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const parsedOrder = Number(value(form, "sort_order"));
  const sortOrder = Number.isInteger(parsedOrder) && parsedOrder >= 0 && parsedOrder <= 100000 ? parsedOrder : 0;
  const availability = value(form, "availability");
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
      benefits: value(form, "benefits").split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
      logo_url: optional(form, "logo_url"),
      logo_alt: optional(form, "logo_alt"),
      image_url: optional(form, "image_url"),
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
