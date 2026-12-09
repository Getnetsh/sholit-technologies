"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest, parsePage } from "../../content-api";

export async function saveApplicationDecision(form: FormData) {
  const requestedPage = form.get("page");
  const page = parsePage(typeof requestedPage === "string" ? requestedPage : undefined);
  const reference = form.get("reference");
  const outcome = form.get("outcome");
  const url = `/admin/applications?page=${page}`;
  if (
    typeof reference !== "string" ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(reference) ||
    (outcome !== "accepted" && outcome !== "declined") ||
    form.get("confirm") !== "on"
  ) redirect(`${url}&decision=invalid`);

  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");

  const response = await apiRequest(`/api/v1/admin/applications/${reference}/decision`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ outcome }),
  }, 40000);
  const reviewUrl = `${url}&reference=${encodeURIComponent(reference)}`;
  if (!response?.ok) {
    const payload = await response?.json().catch(() => undefined);
    const status = response?.status;
    const notice = payload?.detail?.code === "email_not_configured" ? "email-unconfigured"
      : status === 401 || status === 403 ? "forbidden"
      : status === 405 || (status === 404 && payload?.detail === "Not Found") ? "restart-api"
      : status === 404 ? "missing"
      : status === 409 ? "existing"
      : status === 503 ? "save-failed"
      : "unconfirmed";
    redirect(`${reviewUrl}&decision=${notice}`);
  }

  const result = await response.json() as { email_sent: boolean };
  redirect(`${reviewUrl}&decision=${result.email_sent ? "sent" : "mail-failed"}`);
}
