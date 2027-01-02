"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest, parsePage } from "../../content-api";
import type { ApplicationDetail, RescoreResponse } from "./applications-types";

const UUID_RE = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export async function saveApplicationDecision(form: FormData) {
  const requestedPage = form.get("page");
  const page = parsePage(typeof requestedPage === "string" ? requestedPage : undefined);
  const reference = form.get("reference");
  const outcome = form.get("outcome");
  const job = typeof form.get("job") === "string" ? String(form.get("job")).trim() : "";
  const status = typeof form.get("status") === "string" ? String(form.get("status")).trim() : "";
  const sort = typeof form.get("sort") === "string" ? String(form.get("sort")).trim() : "";
  const q = typeof form.get("q") === "string" ? String(form.get("q")).trim() : "";

  const params = new URLSearchParams({ page: String(page) });
  if (job) params.set("job", job);
  if (status && status !== "all") params.set("status", status);
  if (sort && sort !== "relevance") params.set("sort", sort);
  if (q) params.set("q", q);

  if (
    typeof reference !== "string" ||
    !UUID_RE.test(reference) ||
    (outcome !== "accepted" && outcome !== "declined") ||
    form.get("confirm") !== "on"
  ) {
    params.set("decision", "invalid");
    redirect(`/admin/applications?${params.toString()}`);
  }

  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");

  const response = await apiRequest(
    `/api/v1/admin/applications/${reference}/decision`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ outcome }),
    },
    40000,
  );
  params.set("reference", reference);
  if (!response?.ok) {
    const payload = await response?.json().catch(() => undefined);
    const httpStatus = response?.status;
    const notice =
      payload?.detail?.code === "email_not_configured"
        ? "email-unconfigured"
        : httpStatus === 401 || httpStatus === 403
          ? "forbidden"
          : httpStatus === 405 || (httpStatus === 404 && payload?.detail === "Not Found")
            ? "restart-api"
            : httpStatus === 404
              ? "missing"
              : httpStatus === 409
                ? "existing"
                : httpStatus === 503
                  ? "save-failed"
                  : "unconfirmed";
    params.set("decision", notice);
    redirect(`/admin/applications?${params.toString()}`);
  }

  const result = (await response.json()) as { email_sent: boolean };
  params.set("decision", result.email_sent ? "sent" : "mail-failed");
  redirect(`/admin/applications?${params.toString()}`);
}

export async function fetchApplicationDetail(
  reference: string,
): Promise<{ ok: true; data: ApplicationDetail } | { ok: false; error: string }> {
  if (!UUID_RE.test(reference)) {
    return { ok: false, error: "Invalid application reference." };
  }
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) {
    return { ok: false, error: "Please sign in again." };
  }
  const response = await apiRequest(
    `/api/v1/admin/applications/${reference}`,
    { headers: { Authorization: `Bearer ${token}` } },
    15000,
  );
  if (!response?.ok) {
    if (response?.status === 404) return { ok: false, error: "Application not found." };
    if (response?.status === 403) return { ok: false, error: "Your role does not allow viewing this application." };
    return { ok: false, error: "Could not load applicant details. Try again." };
  }
  const data = (await response.json()) as ApplicationDetail;
  return { ok: true, data };
}

export async function rescoreApplicationAction(
  reference: string,
): Promise<{ ok: true; data: RescoreResponse } | { ok: false; error: string }> {
  if (!UUID_RE.test(reference)) {
    return { ok: false, error: "Invalid application reference." };
  }
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) {
    return { ok: false, error: "Please sign in again." };
  }
  const response = await apiRequest(
    `/api/v1/admin/applications/${reference}/score`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    },
    65000,
  );
  if (!response?.ok) {
    if (response?.status === 403) return { ok: false, error: "Your role does not allow scoring applications." };
    if (response?.status === 404) return { ok: false, error: "Application not found." };
    return { ok: false, error: "Scoring request could not be completed. Try again." };
  }
  const data = (await response.json()) as RescoreResponse;
  return { ok: true, data };
}
