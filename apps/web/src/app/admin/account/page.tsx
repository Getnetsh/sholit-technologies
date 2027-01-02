import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { changeOwnPassword } from "../session";
import { getStaffSession } from "../session-verification";
import { ROLE_DETAILS } from "../staff/staff-roles";
import { listAIEndpoints } from "./ai-endpoints-actions";
import AIEndpointsManager from "./ai-endpoints-manager";
import "../staff/staff.css";
import "./ai-endpoints.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Settings & Account | Sholit Technologies",
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  mismatch: "The new passwords don’t match.",
  short: "Use a new password of at least 12 characters.",
  current: "Your current password is incorrect.",
  session: "Your session expired. Sign in again.",
  rate: "Too many attempts. Wait a minute and try again.",
  unavailable: "Your password couldn’t be changed. Try again shortly.",
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ first?: string; changed?: string; error?: string }>;
}) {
  const session = await getStaffSession();
  if (!session) redirect("/admin");
  const query = await searchParams;

  const canManageAI =
    !session.mustChangePassword && (session.role === "super_admin" || session.role === "admin");
  const aiEndpointsResult = canManageAI ? await listAIEndpoints() : null;

  return (
    <main className="sholit-staff">
      <header className="staff-heading">
        <div>
          <p className="staff-eyebrow">Administration</p>
          <h1>Settings &amp; Account</h1>
          <p className="staff-muted">
            {session.name ? `${session.name} · ` : ""}
            {session.email ?? "Staff account"} · {ROLE_DETAILS[session.role].label}
          </p>
        </div>
        {!session.mustChangePassword && (
          <Link className="staff-button staff-button-quiet" href="/admin">
            Back to dashboard
          </Link>
        )}
      </header>

      {session.mustChangePassword && (
        <p className="staff-notice" role="status">
          {query.first ? "Welcome! " : ""}You signed in with a temporary password. Choose your own password to continue.
        </p>
      )}
      {query.changed && (
        <p className="staff-notice" role="status">
          Password changed. Any other devices signed in to this account were signed out.
        </p>
      )}
      {query.error && (
        <p className="staff-notice staff-notice-error" role="alert">
          {ERRORS[query.error] ?? ERRORS.unavailable}
        </p>
      )}

      {canManageAI && aiEndpointsResult && (
        <AIEndpointsManager
          initialItems={aiEndpointsResult.ok ? aiEndpointsResult.items : []}
          initialError={aiEndpointsResult.ok ? undefined : aiEndpointsResult.error}
        />
      )}

      {session.method === "password" ? (
        <section className="staff-panel" aria-labelledby="password-title">
          <div>
            <h2 id="password-title">Change password</h2>
            <p className="staff-muted">
              Use at least 12 characters. A short phrase of unrelated words is strong and easy to remember.
            </p>
          </div>
          <form className="staff-invite" action={changeOwnPassword}>
            <label>
              Current password
              <input name="current_password" type="password" autoComplete="current-password" maxLength={1024} required />
            </label>
            <label>
              New password
              <input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={1024} required />
            </label>
            <label>
              Repeat new password
              <input name="confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={1024} required />
            </label>
            <button className="staff-button" type="submit">
              Change password
            </button>
          </form>
        </section>
      ) : (
        <section className="staff-panel">
          <h2>Password</h2>
          <p className="staff-muted">
            This account signs in through the email invitation service. To change its password, sign out and use “Forgot
            your password?” on the sign-in page.
          </p>
        </section>
      )}
    </main>
  );
}
