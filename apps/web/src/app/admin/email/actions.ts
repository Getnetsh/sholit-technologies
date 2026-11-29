"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest } from "../../content-api";
import { errorReason } from "../admin-uploads";

export type EmailDraft = {
  template: "announcement" | "marketing";
  subject: string; preheader: string; headline: string; body: string; cta_label: string; cta_url: string;
};

async function token() {
  const value = (await cookies()).get("sholit_admin_session")?.value;
  if (!value) redirect("/admin");
  return value;
}

function draftFrom(form: FormData): EmailDraft {
  const text = (name: string, max: number) => String(form.get(name) ?? "").trim().slice(0, max);
  return {
    template: form.get("template") === "marketing" ? "marketing" : "announcement",
    subject: text("subject", 150), preheader: text("preheader", 150), headline: text("headline", 150),
    body: text("body", 4000), cta_label: text("cta_label", 60), cta_url: text("cta_url", 500),
  };
}

function context(draft: EmailDraft) {
  const { template: _template, ...rest } = draft;
  return rest;
}

/** Used by the live preview in the composer. */
export async function previewEmail(draft: EmailDraft): Promise<{ subject: string; html: string } | { error: string }> {
  const response = await apiRequest("/api/v1/admin/email/preview", {
    method: "POST",
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ template: draft.template, context: context(draft) }),
  }, 10000);
  if (!response?.ok) return { error: response ? await errorReason(response) : "Preview unavailable." };
  const { subject, html } = await response.json() as { subject: string; html: string };
  return { subject, html };
}

export async function sendTemplateTest(form: FormData) {
  const template = String(form.get("template") ?? "");
  const response = await apiRequest("/api/v1/admin/email/test", {
    method: "POST",
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ template, context: {} }),
  }, 15000);
  if (response?.ok) redirect(`/admin/email?tested=${encodeURIComponent((await response.json() as { sent_to: string }).sent_to)}`);
  redirect(`/admin/email?error=${encodeURIComponent(response ? await errorReason(response) : "The email service did not respond.")}`);
}

export async function sendDraft(form: FormData) {
  const draft = draftFrom(form);
  const intent = form.get("intent");
  const auth = { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" };
  if (intent === "test") {
    const response = await apiRequest("/api/v1/admin/email/test", { method: "POST", headers: auth, body: JSON.stringify({ template: draft.template, context: context(draft) }) }, 15000);
    if (response?.ok) redirect(`/admin/email?tested=${encodeURIComponent((await response.json() as { sent_to: string }).sent_to)}#compose`);
    redirect(`/admin/email?error=${encodeURIComponent(response ? await errorReason(response) : "The email service did not respond.")}#compose`);
  }
  if (form.get("confirm") !== "on") redirect(`/admin/email?error=${encodeURIComponent("Tick the confirmation box before sending to recipients.")}#compose`);
  const recipients = String(form.get("recipients") ?? "").split(/[\s,;]+/).map((value) => value.trim()).filter(Boolean).slice(0, 200);
  const response = await apiRequest("/api/v1/admin/email/broadcast", {
    method: "POST", headers: auth,
    body: JSON.stringify({ template: draft.template, context: context(draft), recipients, include_all_staff: form.get("all_staff") === "on" }),
  }, 120000);
  if (response?.ok) {
    const result = await response.json() as { sent: number; failed: string[] };
    redirect(`/admin/email?sent=${result.sent}&failed=${result.failed.length}#compose`);
  }
  redirect(`/admin/email?error=${encodeURIComponent(response ? await errorReason(response) : "The email service did not respond.")}#compose`);
}
