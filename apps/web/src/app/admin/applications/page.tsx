import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { saveApplicationDecision } from "./actions";
import { apiRequest, parsePage } from "../../content-api";

export const metadata: Metadata = {
  title: "Applications | Sholit Technologies",
  robots: { index: false, follow: false },
};

type ApplicationPage = {
  items: { id: string; details: { name: string; job_title: string; email: string; cover_letter: string; decision?: "accepted" | "declined" } }[];
  has_next_page: boolean;
};

export default async function Applications({ searchParams }: { searchParams: Promise<{ page?: string; decision?: string; reference?: string }> }) {
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const query = await searchParams;
  const page = parsePage(query.page);
  const notices: Record<string, string> = {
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
  const notice = query.decision && Object.hasOwn(notices, query.decision) ? notices[query.decision] : undefined;
  const response = await apiRequest(`/api/v1/admin/applications?page=${page}`, { headers: { Authorization: `Bearer ${token}` } });
  const data = response?.ok ? await response.json() as ApplicationPage : undefined;
  const reference = typeof query.reference === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(query.reference)
    ? query.reference : undefined;
  const reviewedApplication = data?.items.find((item) => item.id === reference);
  return (
    <main id="main" className="sholit-admin-page">
      <header className="sholit-admin-page-heading">
        <div>
          <p className="sholit-admin-eyebrow">Content &amp; recruitment</p>
          <h1>Applications</h1>
          <p>Review submitted applications and candidate details.</p>
        </div>
      </header>
      {notice && (
        <div className="sholit-admin-notice" data-state={query.decision === "sent" ? "success" : "error"} role="status">
          {reviewedApplication && <div><strong>{reviewedApplication.details.job_title}</strong></div>}
          {reference && <div>Application reference <code>{reference}</code></div>}
          <div>{notice}</div>
        </div>
      )}
      <section className="sholit-admin-panel" aria-labelledby="applications-list-title">
        <div className="sholit-admin-panel-heading">
          <h2 id="applications-list-title">Job applications</h2>
          {data && <p>Page {page}</p>}
        </div>
        {!data && (
          <p className="sholit-admin-notice" data-state="error" role="alert">
            {response?.status === 403 ? "Your role does not allow application access." : "Applications are temporarily unavailable."}
          </p>
        )}
        {data?.items.length === 0 && (
          <div className="sholit-admin-empty">
            <h3>No applications on this page</h3>
            <p>New applications will appear here when candidates apply.</p>
          </div>
        )}
        {data?.items.map((item) => (
          <details className="sholit-admin-entry" key={item.id} open={item.id === reference || undefined}>
            <summary>{item.details.job_title} · {item.details.name} · {item.details.decision === "accepted" ? "Accepted" : item.details.decision === "declined" ? "Declined" : "Pending review"}</summary>
            <div className="sholit-admin-entry-content">
              <p>Application reference <code>{item.id}</code></p>
              <p>{item.details.email}</p>
              <p className="sholit-admin-preserved-text">{item.details.cover_letter}</p>
              <a className="sholit-admin-inline-link" href={`/admin/applications/${item.id}/cv`}>Download resume</a>
              {!item.details.decision && (
                <form action={saveApplicationDecision} className="sholit-admin-form">
                  <input type="hidden" name="reference" value={item.id} />
                  <input type="hidden" name="page" value={page} />
                  <label>Review outcome
                    <select name="outcome" defaultValue="" required>
                      <option value="" disabled>Choose an outcome</option>
                      <option value="accepted">Accept application</option>
                      <option value="declined">Decline application</option>
                    </select>
                  </label>
                  <label className="sholit-admin-checkbox">
                    <input type="checkbox" name="confirm" required />
                    Confirm final decision and notify {item.details.email}
                  </label>
                  <button className="sholit-admin-button is-primary" type="submit">Save and email applicant</button>
                </form>
              )}
            </div>
          </details>
        ))}
        <nav className="sholit-admin-pagination" aria-label="Application pages">
          {page > 1 && <Link className="sholit-admin-button" href={`?page=${page - 1}`}>Previous page</Link>}
          {data?.has_next_page && page < 10000 && <Link className="sholit-admin-button" href={`?page=${page + 1}`}>Next page</Link>}
        </nav>
      </section>
    </main>
  );
}
