"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest } from "../../content-api";
import { errorReason, imageAddress, lines } from "../admin-uploads";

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
