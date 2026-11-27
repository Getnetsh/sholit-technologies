"use server";

import { apiRequest } from "../../content-api";

export async function applyForJob(slug: string, _state: { message: string; success: boolean }, form: FormData) {
  const file = form.get("cv");
  if (slug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return { message: "The position could not be found.", success: false };
  }
  if (!(file instanceof File) || file.size === 0 || file.size > 512 * 1024) {
    return { message: "Choose a PDF resume of 512 KiB or less.", success: false };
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
    return { message: "Application received. Reference: " + receipt.reference, success: true };
  }
  if (response?.status === 404) return { message: "This position is no longer open.", success: false };
  if (response?.status === 429) return { message: "Too many submissions right now. Wait a minute and try again.", success: false };
  if (response?.status === 422) return { message: "Check the required fields and choose a valid PDF resume.", success: false };
  return { message: "We could not confirm your application. Try again later.", success: false };
}
