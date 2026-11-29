"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest } from "../../content-api";
import { copyDefaults } from "../../site-copy";
import { SITE_COPY_TAG } from "../../site-copy-server";

async function token() {
  const value = (await cookies()).get("sholit_admin_session")?.value;
  if (!value) redirect("/admin");
  return value;
}

function target(form: FormData) {
  const key = String(form.get("key") ?? "");
  const section = String(form.get("section") ?? "");
  if (!copyDefaults[key] || !/^[a-z-]+$/.test(section)) redirect("/admin/site-content?error=unknown");
  return { key, section };
}

function resultUrl(section: string, key: string, status: number | undefined, ok: string) {
  const outcome = status === 403 ? "error=permissions" : status === 401 ? "error=session" : ok;
  return `/admin/site-content?${outcome}&block=${encodeURIComponent(key)}&open=${section}#${encodeURIComponent(key)}`;
}

export async function saveSiteBlock(form: FormData) {
  const { key, section } = target(form);
  const defaults = copyDefaults[key];
  const english = String(form.get("text_en") ?? "").trim();
  const amharic = String(form.get("text_am") ?? "").trim();
  // Store only what differs from the shipped default, so future default improvements still apply.
  const change = {
    text_en: english && english !== defaults.en ? english : null,
    text_am: amharic && amharic !== defaults.am ? amharic : null,
    hidden: form.get("hidden") === "on",
  };
  const unchanged = !change.text_en && !change.text_am && !change.hidden;
  const response = await apiRequest(`/api/v1/admin/site-blocks/${key}`, unchanged
    ? { method: "DELETE", headers: { Authorization: `Bearer ${await token()}` } }
    : { method: "PUT", headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" }, body: JSON.stringify(change) });
  if (response?.ok) updateTag(SITE_COPY_TAG);
  redirect(resultUrl(section, key, response?.status, response?.ok ? "saved=1" : "error=unavailable"));
}

export async function resetSiteBlock(form: FormData) {
  const { key, section } = target(form);
  const response = await apiRequest(`/api/v1/admin/site-blocks/${key}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${await token()}` },
  });
  if (response?.ok) updateTag(SITE_COPY_TAG);
  redirect(resultUrl(section, key, response?.status, response?.ok ? "reset=1" : "error=unavailable"));
}
