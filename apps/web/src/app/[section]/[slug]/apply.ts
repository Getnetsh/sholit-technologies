"use server";

import { apiRequest } from "../../content-api";
import { formStrings, type Locale } from "../../form-strings";

export async function applyForJob(slug: string, locale: Locale, _state: { message: string; success: boolean }, form: FormData) {
  const r = formStrings(locale === "am" ? "am" : "en").result;
  const file = form.get("cv");
  if (slug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return { message: r.jobMissing, success: false };
  }
  if (!(file instanceof File) || file.size === 0 || file.size > 512 * 1024) {
    return { message: r.resumeInvalid, success: false };
  }
  const response = await apiRequest(`/api/v1/careers/${slug}/apply`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: form.get("name"),
      email: form.get("email"),
      cover_letter: form.get("cover_letter"),
      consent: form.get("consent") === "on",
      cv: Buffer.from(await file.arrayBuffer()).toString("base64"),
    }),
  });
  if (response?.status === 201) {
    const receipt = await response.json();
    return { message: r.applicationReceived(receipt.reference), success: true };
  }
  if (response?.status === 404) return { message: r.jobClosed, success: false };
  if (response?.status === 429) return { message: r.rate, success: false };
  if (response?.status === 422) return { message: r.applicationValidation, success: false };
  return { message: r.applicationFailed, success: false };
}
