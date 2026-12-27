"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest, isContentKind } from "../../content-api";
import { errorReason, imageAddress, lines } from "../admin-uploads";

function optionalText(form: FormData, name: string): string | null {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() || null : null;
}

export async function saveContent(form: FormData) {
  const kind = form.get("kind");
  const slug = form.get("slug");
  if (typeof kind !== "string" || !isContentKind(kind)) redirect("/admin/content/projects?error=1");
  const base = `/admin/content/${kind}`;
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  if (typeof slug !== "string" || slug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) redirect(base + "?error=1");
  let card = {};
  if (kind === "projects") {
    const image = await imageAddress(form, "image", token);
    if ("error" in image) redirect(`${base}?error=1&reason=${encodeURIComponent(image.error)}`);
    const order = Number(optionalText(form, "sort_order") ?? 0);
    card = {
      section: optionalText(form, "section"),
      card_label: optionalText(form, "card_label"),
      card_label_am: optionalText(form, "card_label_am"),
      categories: form.getAll("categories").filter((value): value is string => typeof value === "string"),
      technologies: lines(form, "technologies"),
      icon: optionalText(form, "icon"),
      card_color: optionalText(form, "card_color"),
      card_background: form.get("card_background_default") === "on" ? null : optionalText(form, "card_background"),
      image_url: image.url,
      link_url: optionalText(form, "link_url"),
      link_label: optionalText(form, "link_label"),
      link_label_am: optionalText(form, "link_label_am"),
      sort_order: Number.isInteger(order) && order >= 0 && order <= 100000 ? order : 0,
    };
  }
  const published = form.get("published") === "on";
  const response = await apiRequest(`/api/v1/admin/content/${kind}/${slug}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      title: form.get("title"),
      summary: form.get("summary"),
      body: form.get("body"),
      title_am: optionalText(form, "title_am"),
      summary_am: optionalText(form, "summary_am"),
      body_am: optionalText(form, "body_am"),
      published,
      ...(kind === "careers" && {
        job_location: optionalText(form, "job_location"),
        job_location_am: optionalText(form, "job_location_am"),
        employment_type: optionalText(form, "employment_type"),
        workplace_type: optionalText(form, "workplace_type"),
        expires_on: optionalText(form, "expires_on"),
      }),
      ...card,
    }),
  });
  if (response?.ok) {
    const query = new URLSearchParams({ saved: "1" });
    if (kind === "careers" && published) query.set("job", slug);
    redirect(`${base}?${query}`);
  }
  const reason = response ? await errorReason(response) : "The content service did not respond. Try again.";
  redirect(`${base}?error=1&reason=${encodeURIComponent(reason)}`);
}

export async function deleteContent(form: FormData) {
  const kind = form.get("kind");
  const slug = form.get("slug");
  if (typeof kind !== "string" || !isContentKind(kind)) redirect("/admin/content/projects?error=1");
  const base = `/admin/content/${kind}`;
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  if (typeof slug !== "string" || slug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) redirect(base + "?error=1");
  const response = await apiRequest(`/api/v1/admin/content/${kind}/${slug}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  redirect(base + (response?.ok ? "?deleted=1" : "?error=1"));
}
