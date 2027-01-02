"use server";

import { apiRequest } from "../../content-api";
import { formStrings, type Locale } from "../../form-strings";

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSION_RE = /\.(pdf|docx?)$/i;
const ALLOWED_MIME_TYPES = new Set([
  "",
  "application/octet-stream",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export type ApplicationActionState = {
  message: string;
  success: boolean;
  referenceCode?: string;
};

export async function applyForJob(
  slug: string,
  locale: Locale,
  _state: ApplicationActionState,
  form: FormData,
): Promise<ApplicationActionState> {
  const strings = formStrings(locale === "am" ? "am" : "en");
  const r = strings.result;
  const file = form.get("cv");

  if (slug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return { message: r.jobMissing, success: false };
  }

  const name = typeof form.get("name") === "string" ? String(form.get("name")).trim() : "";
  const email = typeof form.get("email") === "string" ? String(form.get("email")).trim() : "";
  const coverLetter = typeof form.get("cover_letter") === "string" ? String(form.get("cover_letter")).trim() : "";
  const consent = form.get("consent") === "on";

  if (!name || !email || !consent) {
    return { message: r.applicationValidation, success: false };
  }
  if (coverLetter.length < 10) {
    return { message: strings.errMinimum(10), success: false };
  }
  if (!(file instanceof File) || file.size === 0) {
    return { message: strings.resumeRequired, success: false };
  }
  if (!ALLOWED_EXTENSION_RE.test(file.name) || !ALLOWED_MIME_TYPES.has(file.type)) {
    return { message: strings.resumeUnsupported, success: false };
  }
  if (file.size > MAX_RESUME_BYTES) {
    return { message: r.resumeTooLarge, success: false };
  }

  const response = await apiRequest(
    `/api/v1/careers/${slug}/apply`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        cover_letter: coverLetter,
        consent,
        cv: Buffer.from(await file.arrayBuffer()).toString("base64"),
        cv_filename: file.name,
      }),
    },
    30000,
  );

  if (response?.status === 201) {
    const receipt = (await response.json()) as { reference: string; reference_code?: string | null };
    const displayRef = receipt.reference_code || receipt.reference;
    return {
      message: r.applicationReceived(displayRef),
      success: true,
      referenceCode: displayRef,
    };
  }
  if (response?.status === 404) return { message: r.jobClosed, success: false };
  if (response?.status === 413) return { message: r.resumeTooLarge, success: false };
  if (response?.status === 415) return { message: strings.resumeUnsupported, success: false };
  if (response?.status === 429) return { message: r.rate, success: false };
  if (response?.status === 422) {
    const payload = await response.json().catch(() => undefined);
    if (locale !== "am" && typeof payload?.detail === "string" && payload.detail.trim()) {
      return { message: payload.detail.trim().slice(0, 300), success: false };
    }
    return { message: r.applicationValidation, success: false };
  }
  if (response?.status === 503) {
    return { message: r.applicationUnavailable, success: false };
  }
  return { message: r.applicationFailed, success: false };
}
