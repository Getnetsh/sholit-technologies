import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { requestPasswordReset, signIn, signOut } from "./session";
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
  const token = (await cookies()).get("sholit_admin_session")?.value;
  const configured = !!process.env.SUPABASE_URL && !!process.env.SUPABASE_PUBLISHABLE_KEY;
  const result = token ? await loadInquiries(token, page) : null;

  return (
    <main id="main" className="shell section subpage">
      <h1>{token ? "Dashboard" : "Administration"}</h1>
      {!configured && <p>Administration is unavailable until the sign-in provider is configured.</p>}
      {configured && !token && (
        <>
        {query.recovery && <p role="status">If that address belongs to a staff account, a password reset email will arrive shortly.</p>}
        {query.password && <p role="status">Password updated. Sign in with your new password.</p>}
        <form className="inquiry-form" action={signIn}>
          <label>Email<input name="email" type="email" required maxLength={254} autoComplete="username" /></label>
          <label>Password<input name="password" type="password" required maxLength={1024} autoComplete="current-password" /></label>
          {query.error && <p role="alert">{query.error === "unavailable" ? "The sign-in service is temporarily unavailable." : "Sign-in failed. Check your email and password."}</p>}
          <button className="button" type="submit">Sign in</button>
        </form>
        <details className="page-details"><summary>Forgot your password?</summary>
          <form className="inquiry-form" action={requestPasswordReset}>
            <label>Email<input name="email" type="email" required maxLength={254} autoComplete="username" /></label>
            <button className="button button-secondary" type="submit">Send reset link</button>
          </form>
        </details>
        </>
      )}
      {token && (
        <div className="page-details">
          <form action={signOut}><button className="button button-secondary" type="submit">Sign out</button></form>
          {result && typeof result !== "string" && (
            <dl className="admin-metrics" aria-label="Dashboard summary">
              <div><dt>Service areas</dt><dd>{services.length}</dd></div>
              <div><dt>Inquiries on this page</dt><dd>{result.items.length}</dd></div>
              <div><dt>Project requests on this page</dt><dd>{result.items.filter((item) => item.kind === "project").length}</dd></div>
            </dl>
          )}
          <h2 id="admin-inquiries">Recent Inquiries</h2>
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
