"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest, isContentKind } from "../../content-api";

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
      published: form.get("published") === "on",
    }),
  });
  redirect(base + (response?.ok ? "?saved=1" : "?error=1"));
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
