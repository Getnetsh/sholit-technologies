import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getStaffSession } from "./session-verification";
import Link from "next/link";
import { redirect } from "next/navigation";
import AdminLogin from "./admin-login";
import DashboardOverview from "./dashboard-overview";
import { loadAnalytics } from "./analytics-client";
import { services } from "../services";

export const metadata: Metadata = { title: "Administration | Sholit Technologies", robots: { index: false, follow: false } };

type RecordPage = {
  items: { id: string; kind: string; details: Record<string, string | boolean | null>; created_at: string }[];
  has_next_page: boolean;
};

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
            serviceCount={services.length}
            analytics={analytics}
          />
          <h2 id="admin-inquiries" className="sholit-inquiries-title">Recent Inquiries</h2>
          {typeof result === "string" && <p role="alert">{result}</p>}
          {result && typeof result !== "string" && (
            <>
              {result.items.length === 0 && <p>No inquiries on this page.</p>}
              {result.items.map((item) => (
                <details className="service" key={item.id}>
                  <summary>{item.kind === "project" ? "Project request" : "Contact message"} · {item.created_at.slice(0, 10)}</summary>
                  <dl className="form-review page-details">
                    {Object.entries(item.details).map(([key, value]) => value && typeof value === "string"
                      ? <div key={key}><dt>{key.replaceAll("_", " ")}</dt><dd>{value}</dd></div>
                      : null)}
                    <div><dt>Reference</dt><dd>{item.id}</dd></div>
                  </dl>
                </details>
              ))}
              <nav className="form-actions" aria-label="Inquiry pages">
                {page > 1 && <Link href={`/admin?page=${page - 1}`}>Previous page</Link>}
                {result.has_next_page && page < 10000 && <Link href={`/admin?page=${page + 1}`}>Next page</Link>}
              </nav>
            </>
          )}
        </div>
      )}
    </main>
  );
}
