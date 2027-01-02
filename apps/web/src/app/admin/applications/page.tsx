import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest, parsePage } from "../../content-api";
import { getStaffSession } from "../session-verification";
import ApplicationsWorkspace from "./applications-workspace";
import type { ApplicationDetail, ApplicationListPage } from "./applications-types";
import "./applications.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Applications | Sholit Technologies",
  robots: { index: false, follow: false },
};

const NOTICES: Record<string, string> = {
  sent: "Decision saved and the email provider accepted the message.",
  "mail-failed": "Decision saved. Email sending failed. Contact the applicant directly.",
  existing: "A decision has already been recorded for this application.",
  invalid: "Choose an outcome and confirm before saving.",
  "email-unconfigured": "Decision not saved. Configure SMTP or Resend on the API, restart it, then try again.",
  forbidden: "Your session or staff role does not allow saving this decision.",
  "restart-api": "The review endpoint is unavailable. Restart the API with the latest code, then try again.",
  missing: "This application could not be found.",
  "save-failed": "The API could not save the decision. Try again when application storage is available.",
  unconfirmed: "No confirmation came back from the API. Check the recorded outcome before trying again.",
};

function paginationHref(
  targetPage: number,
  filters: { job: string; status: string; sort: "relevance" | "newest"; q: string },
): string {
  const params = new URLSearchParams({ page: String(targetPage) });
  if (filters.job) params.set("job", filters.job);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.sort !== "relevance") params.set("sort", filters.sort);
  if (filters.q) params.set("q", filters.q);
  return `/admin/applications?${params.toString()}`;
}

export default async function Applications({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    job?: string;
    status?: string;
    sort?: string;
    q?: string;
    decision?: string;
    reference?: string;
  }>;
}) {
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");

  const session = await getStaffSession();
  const canConfigureAI = session?.role === "super_admin" || session?.role === "admin";

  const query = await searchParams;
  const page = parsePage(query.page);
  const job = typeof query.job === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(query.job) ? query.job : "";
  const status =
    query.status === "pending" || query.status === "accepted" || query.status === "declined"
      ? query.status
      : "all";
  const sort: "relevance" | "newest" = query.sort === "newest" ? "newest" : "relevance";
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 160) : "";

  const apiParams = new URLSearchParams({
    page: String(page),
    status,
    sort,
  });
  if (job) apiParams.set("job_slug", job);
  if (q) apiParams.set("search", q);

  const response = await apiRequest(`/api/v1/admin/applications?${apiParams.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  }, 15000);

  if (response?.status === 401) redirect("/admin");
  const data = response?.ok ? ((await response.json()) as ApplicationListPage) : undefined;

  const notice = query.decision && Object.hasOwn(NOTICES, query.decision) ? NOTICES[query.decision] : undefined;
  const reference =
    typeof query.reference === "string" &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(query.reference)
      ? query.reference
      : undefined;
  const reviewedApplication = data?.items.find((item) => item.id === reference);

  let initialDetail: ApplicationDetail | null = null;
  if (reference && reviewedApplication) {
    const detailResponse = await apiRequest(`/api/v1/admin/applications/${reference}`, {
      headers: { Authorization: `Bearer ${token}` },
    }, 15000);
    if (detailResponse?.ok) {
      initialDetail = (await detailResponse.json()) as ApplicationDetail;
    }
  }

  const filters = { page, job, status, sort, q };
  const workspaceKey = `${page}:${job}:${status}:${sort}:${q}:${reference ?? ""}:${data?.total ?? 0}`;

  return (
    <main id="main" className="sholit-admin-page">
      <header className="sholit-admin-page-heading">
        <div>
          <p className="sholit-admin-eyebrow">Content &amp; recruitment</p>
          <h1>Applications</h1>
          <p>Review ranked applicants, inspect resume previews, and record hiring decisions.</p>
        </div>
        {canConfigureAI && (
          <Link className="sholit-admin-button" href="/admin/account#ai-endpoints">
            AI Scoring Settings
          </Link>
        )}
      </header>

      {notice && (
        <div
          className="sholit-admin-notice"
          data-state={query.decision === "sent" ? "success" : "error"}
          role="status"
        >
          {reviewedApplication && (
            <div>
              <strong>{reviewedApplication.details.job_title}</strong> — {reviewedApplication.details.name}
            </div>
          )}
          {(reviewedApplication?.reference_code || reference) && (
            <div>
              Application reference <code>{reviewedApplication?.reference_code ?? reference}</code>
            </div>
          )}
          <div>{notice}</div>
        </div>
      )}

      {!data ? (
        <section className="sholit-admin-panel">
          <p className="sholit-admin-notice" data-state="error" role="alert">
            {response?.status === 403
              ? "Your role does not allow application access."
              : "Applications are temporarily unavailable."}
          </p>
        </section>
      ) : (
        <>
          <ApplicationsWorkspace
            key={workspaceKey}
            data={data}
            filters={filters}
            initialDetail={initialDetail}
            canConfigureAI={canConfigureAI}
          />
          <nav className="sholit-admin-pagination" aria-label="Application pages">
            {page > 1 && (
              <Link className="sholit-admin-button" href={paginationHref(page - 1, filters)}>
                Previous page
              </Link>
            )}
            {data.has_next_page && page < 10000 && (
              <Link className="sholit-admin-button" href={paginationHref(page + 1, filters)}>
                Next page
              </Link>
            )}
          </nav>
        </>
      )}
    </main>
  );
}
