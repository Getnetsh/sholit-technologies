import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getStaffSession } from "./session-verification";
import Link from "next/link";
import { redirect } from "next/navigation";
import AdminLogin from "./admin-login";
import DashboardOverview from "./dashboard-overview";
import { loadAnalytics } from "./analytics-client";
import { services } from "../services";
import { InquiryReplies, InquiryReplyForm } from "./inquiry-reply-form";

export const metadata: Metadata = { title: "Administration | Sholit Technologies", robots: { index: false, follow: false } };

type RecordPage = {
  items: {
    id: string;
    kind: string;
    details: Record<string, string | boolean | null>;
    created_at: string;
    reply_count: number;
    latest_reply_at: string | null;
  }[];
  has_next_page: boolean;
};

function getInquiryDetail(
  details: Record<string, string | boolean | null>,
  keys: string[],
): string {
  for (const key of keys) {
    const value = details[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return "";
}

async function loadInquiries(token: string, page: number): Promise<RecordPage | string> {
  try {
    const url = new URL("/api/v1/admin/inquiries", process.env.SHOLIT_API_URL ?? "http://localhost:8000");
    url.searchParams.set("page", String(page));
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    if (response.status === 401) return "Your session expired. Sign out and sign in again.";
    if (response.status === 403) return "Your account does not have access to inquiries.";
    if (response.ok) return await response.json() as RecordPage;
  } catch {
    // Keep infrastructure errors out of the browser response.
  }
  return "Inquiries are temporarily unavailable.";
}

export default async function AdminPage({
  searchParams,
}: { searchParams: Promise<{ error?: string; page?: string; recovery?: string; password?: string }> }) {
  const query = await searchParams;
  const requested = Number(query.page ?? "1");
  const page = Number.isInteger(requested) && requested >= 1 && requested <= 10000 ? requested : 1;
  const session = await getStaffSession();

  const token = session
    ? (await cookies()).get("sholit_admin_session")?.value
    : undefined;
  const configured = !!process.env.SUPABASE_URL && !!process.env.SUPABASE_PUBLISHABLE_KEY;
  const [result, analytics] = token
    ? await Promise.all([
        loadInquiries(token, page),
        loadAnalytics(),
      ])
    : [
        null,
        {
          status: "unauthenticated" as const,
          message: "Please sign in to view analytics.",
        },
      ];

  if (session?.mustChangePassword) redirect("/admin/account?first=1");

  if (!token) {
    return <AdminLogin
      error={query.error}
      recovery={query.recovery}
      password={query.password}
      configured={configured}
    />;
  }

  return (
    <main id="main" className="shell section subpage">
      <h1 className={token ? "sholit-sr-only" : undefined}>{token ? "Dashboard" : "Administration"}</h1>
      {token && (
        <div className="page-details">

          <DashboardOverview
            name={session?.name ?? session?.email?.split("@")[0] ?? "Admin"}
            serviceCount={services.length}
            analytics={analytics}
          />
          <section
            id="admin-inquiries"
            className="sholit-inquiries-panel"
            aria-labelledby="admin-inquiries-title"
          >
            <header className="sholit-inquiries-heading">
              <div>
                <h2 id="admin-inquiries-title">Recent inquiries</h2>
                <p>Latest contact and project inquiries</p>
              </div>
              <span className="sholit-inquiries-count">
                {result && typeof result !== "string" ? `${result.items.length} shown` : ""}
              </span>
            </header>
            {typeof result === "string" && <p role="alert">{result}</p>}
            {result && typeof result !== "string" && result.items.length === 0 && (
              <p className="sholit-inquiries-empty">No inquiries on this page.</p>
            )}
            {result && typeof result !== "string" && result.items.length > 0 && (
              <div className="sholit-inquiries-table-wrap">
                <table className="sholit-inquiries-table">
                  <thead>
                    <tr>
                      <th scope="col">Reference</th>
                      <th scope="col">Name</th>
                      <th scope="col">Service / interest</th>
                      <th scope="col">Message</th>
                      <th scope="col">Replies</th>
                      <th scope="col">Received</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.items.map((item) => {
                      const name = getInquiryDetail(item.details, ["name"]);
                      const interest = getInquiryDetail(item.details, ["service", "project_type", "subject"]);
                      const message = getInquiryDetail(item.details, ["message", "project_description", "subject"]);
                      const email = getInquiryDetail(item.details, ["email"]);
                      const subject = getInquiryDetail(item.details, ["subject"]) || "Your inquiry to Sholit Technologies";

                      return (
                        <tr key={item.id} id={`inquiry-${item.id}`}>
                          <td>
                            <span className="sholit-inquiry-kind">
                              {item.kind === "project" ? "Project" : "Contact"}
                            </span>
                            <code title={item.id}>#{item.id.slice(0, 8).toUpperCase()}</code>
                            <details className="sholit-inquiry-details">
                              <summary>View details</summary>
                              <dl>
                                {Object.entries(item.details).map(([key, value]) =>
                                  typeof value === "string" && value ? (
                                    <div key={key}>
                                      <dt>{key.replaceAll("_", " ")}</dt>
                                      <dd>{value}</dd>
                                    </div>
                                  ) : null,
                                )}
                                <div>
                                  <dt>Reference</dt>
                                  <dd>{item.id}</dd>
                                </div>
                              </dl>
                              <InquiryReplies reference={item.id} count={item.reply_count} />
                              {email && <InquiryReplyForm
                                reference={item.id}
                                recipient={email}
                                subject={`Re: ${subject}`.slice(0, 150)}
                              />}
                            </details>
                          </td>
                          <td>
                            <strong>{name || "—"}</strong>
                            {email && <small>{email}</small>}
                          </td>
                          <td>{interest || "—"}</td>
                          <td>
                            <span className="sholit-inquiry-message" title={message}>
                              {message || "—"}
                            </span>
                          </td>
                          <td>
                            <strong>{item.reply_count === 1 ? "1 reply" : `${item.reply_count} replies`}</strong>
                            {item.latest_reply_at && <small>
                              Latest: {new Intl.DateTimeFormat("en-GB", {
                                dateStyle: "medium",
                                timeStyle: "short",
                                timeZone: "UTC",
                              }).format(new Date(item.latest_reply_at))}
                            </small>}
                          </td>
                          <td>
                            {new Intl.DateTimeFormat("en-GB", {
                              dateStyle: "medium",
                              timeZone: "UTC",
                            }).format(new Date(item.created_at))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <nav className="sholit-inquiries-pagination" aria-label="Inquiry pages">
              {page > 1 && <Link href={`/admin?page=${page - 1}`}>Previous page</Link>}
              {result && typeof result !== "string" && result.has_next_page && page < 10000 && (
                <Link href={`/admin?page=${page + 1}`}>Next page</Link>
              )}
            </nav>
          </section>
        </div>
      )}
    </main>
  );
}
