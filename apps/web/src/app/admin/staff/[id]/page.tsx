import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { apiRequest } from "../../../content-api";
import { supportAccount } from "../actions";
import { ROLE_DETAILS, type StaffRole } from "../staff-roles";
import "../staff.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Account details | Sholit Technologies", robots: { index: false, follow: false } };

type Account = {
  id: string; email: string; name: string | null; role: StaffRole; active: boolean; must_change_password: boolean;
  last_sign_in_at: string | null; created_at: string; is_self: boolean; failed_attempts: number; locked_until: string | null;
  active_sessions: number;
};
type Detail = {
  account: Account;
  sessions: { started_at: string; expires_at: string }[];
  activity: { at: string; category: string; action: string; outcome: string; by_this_user: boolean }[];
  email_configured: boolean;
};

const DONE: Record<string, string> = {
  profile: "Saved the name and email. If the email changed, a security notice went to the old address.",
  unlocked: "Unlocked the account. They can sign in again straight away.",
  "signed-out": "Signed this person out on every device.",
  "reset-sent": "Emailed a password reset link. It works once and expires in 60 minutes.",
  password: "Set a temporary password and signed them out everywhere. Share it privately; they’ll choose a new one when they sign in.",
  role: "Changed the role.",
  activated: "Reactivated the account.",
  deactivated: "Deactivated the account and signed them out.",
};

const ACTIVITY: Record<string, string> = {
  login: "Signed in", logout: "Signed out everywhere", password_reset: "Password reset", created: "Account created",
  updated: "Profile updated", role_changed: "Role changed", status_changed: "Status changed",
};

const timeFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Addis_Ababa" });
const when = (value: string | null) => value ? timeFormat.format(new Date(value)) : "Never";

function Action({ id, intent, label, quiet = true, children }: { id: string; intent: string; label: string; quiet?: boolean; children?: React.ReactNode }) {
  return <form action={supportAccount} className="staff-row-form">
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="intent" value={intent} />
    {children}
    <button className={`staff-button${quiet ? " staff-button-quiet" : ""}`} type="submit">{label}</button>
  </form>;
}

export default async function AccountDetailPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ done?: string; error?: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const query = await searchParams;
  const auth = { headers: { Authorization: `Bearer ${token}` } };
  const [detailResponse, listResponse] = await Promise.all([
    apiRequest(`/api/v1/admin/staff-logins/${id}/details`, auth, 12000),
    apiRequest("/api/v1/admin/staff-logins", auth, 12000),
  ]);
  if (detailResponse?.status === 401) redirect("/admin");
  if (detailResponse?.status === 404) notFound();
  const detail = detailResponse?.ok ? await detailResponse.json() as Detail : null;
  const listing = listResponse?.ok ? await listResponse.json() as { viewer_role: StaffRole; assignable_roles: StaffRole[] } : null;

  if (!detail) return <main className="sholit-staff"><Link href="/admin/staff">← All users</Link>
    <section className="staff-panel" role="alert"><h2>Account unavailable</h2><p className="staff-muted">
      {detailResponse?.status === 403 ? "Only admins and super admins can view account details." : "The account service didn’t respond. Try again shortly."}</p></section></main>;

  const { account, sessions, activity } = detail;
  const viewerRole = listing?.viewer_role;
  const canManage = !!viewerRole && !account.is_self && (viewerRole === "super_admin" || !["admin", "super_admin"].includes(account.role));
  const status = !account.active ? ["inactive", "Deactivated"] : account.locked_until ? ["inactive", "Locked after failed sign-ins"]
    : account.must_change_password ? ["invited", "Using a temporary password"] : ["active", "Active"];

  return <main className="sholit-staff">
    <header className="staff-heading">
      <div>
        <p className="staff-eyebrow">User support</p>
        <h1>{account.name ?? account.email}{account.is_self && <span className="staff-you"> (you)</span>}</h1>
        <p className="staff-muted">{account.email} · <span className={`staff-role staff-role-${account.role}`}>{ROLE_DETAILS[account.role].label}</span> · <span className={`staff-status staff-status-${status[0]}`}>{status[1]}</span></p>
      </div>
      <Link className="staff-button staff-button-quiet" href="/admin/staff">← All users</Link>
    </header>

    {query.done && DONE[query.done] && <p className="staff-notice" role="status">{DONE[query.done]}</p>}
    {query.error && <p className="staff-notice staff-notice-error" role="alert">{query.error.slice(0, 300)}</p>}

    <section className="staff-metrics" aria-label="Account summary">
      <article><span>Last sign-in</span><strong className="staff-metric-text">{when(account.last_sign_in_at)}</strong></article>
      <article><span>Signed in on</span><strong>{account.active_sessions} {account.active_sessions === 1 ? "device" : "devices"}</strong></article>
      <article><span>Failed sign-ins in a row</span><strong>{account.failed_attempts}</strong></article>
      <article><span>Account created</span><strong className="staff-metric-text">{when(account.created_at)}</strong></article>
    </section>

    {account.locked_until && <section className="staff-panel staff-alert-panel">
      <div><h2>Locked until {when(account.locked_until)}</h2><p className="staff-muted">Too many wrong passwords in a row. Unlock it if you’ve confirmed it’s really them.</p></div>
      {canManage && <Action id={account.id} intent="unlock" label="Unlock now" quiet={false} />}
    </section>}

    {!canManage && <p className="staff-notice" role="status">{account.is_self ? <>This is your own account. <Link href="/admin/account">Change your password here</Link>.</> : "Only a super admin can change administrator accounts."}</p>}

    {canManage && <div className="staff-support-grid">
      <section className="staff-panel">
        <h2>Name and sign-in email</h2>
        <form action={supportAccount} className="staff-profile-form">
          <input type="hidden" name="id" value={account.id} />
          <input type="hidden" name="intent" value="profile" />
          <label>Full name<input name="name" defaultValue={account.name ?? ""} maxLength={120} /></label>
          <label>Sign-in email<input name="email" type="email" defaultValue={account.email} maxLength={254} required /></label>
          <p className="staff-muted">Changing the email sends a security notice to the old address. Their password stays the same.</p>
          <button className="staff-button" type="submit">Save changes</button>
        </form>
      </section>

      <section className="staff-panel">
        <h2>Password and access</h2>
        <div className="staff-support-actions">
          <div>
            <strong>Email a reset link</strong>
            <p className="staff-muted">{detail.email_configured ? "They choose a new password themselves. Best option." : "Email isn’t set up on the server yet, so use a temporary password instead."}</p>
            {detail.email_configured && <Action id={account.id} intent="send-reset" label="Send reset link" quiet={false} />}
          </div>
          <div>
            <strong>Set a temporary password</strong>
            <p className="staff-muted">Share it privately. They must change it when they sign in.</p>
            <Action id={account.id} intent="password" label="Set password">
              <label><span className="visually-hidden">Temporary password</span><input name="password" type="password" minLength={12} maxLength={1024} autoComplete="new-password" placeholder="At least 12 characters" required /></label>
            </Action>
          </div>
          <div>
            <strong>Sign out everywhere</strong>
            <p className="staff-muted">Ends all {account.active_sessions} active {account.active_sessions === 1 ? "session" : "sessions"}, for example after a lost phone.</p>
            <Action id={account.id} intent="sign-out" label="Sign out all devices" />
          </div>
          <div>
            <strong>Role</strong>
            <Action id={account.id} intent="role" label="Change role">
              <label><span className="visually-hidden">Role</span><select name="role" defaultValue={account.role}>
                {(listing?.assignable_roles ?? []).map((role) => <option key={role} value={role}>{ROLE_DETAILS[role].label}</option>)}
              </select></label>
            </Action>
          </div>
          <div>
            <strong>{account.active ? "Deactivate account" : "Reactivate account"}</strong>
            <p className="staff-muted">{account.active ? "Blocks sign-in and ends all sessions. You can undo this." : "Lets them sign in again."}</p>
            <Action id={account.id} intent={account.active ? "deactivate" : "activate"} label={account.active ? "Deactivate" : "Reactivate"} />
          </div>
        </div>
      </section>
    </div>}

    <section className="staff-panel">
      <h2>Active sessions</h2>
      {sessions.length === 0 ? <p className="staff-muted">Not signed in anywhere right now.</p> : <div className="staff-table-wrap"><table>
        <thead><tr><th scope="col">Signed in</th><th scope="col">Session ends</th></tr></thead>
        <tbody>{sessions.map((item) => <tr key={item.started_at}><td>{when(item.started_at)}</td><td>{when(item.expires_at)}</td></tr>)}</tbody>
      </table></div>}
    </section>

    <section className="staff-panel">
      <h2>Recent activity</h2>
      {activity.length === 0 ? <p className="staff-muted">No recorded activity yet.</p> : <div className="staff-table-wrap"><table>
        <thead><tr><th scope="col">When</th><th scope="col">What happened</th><th scope="col">Result</th><th scope="col">Done by</th></tr></thead>
        <tbody>{activity.map((item, index) => <tr key={`${item.at}-${index}`}>
          <td>{when(item.at)}</td>
          <td>{ACTIVITY[item.action] ?? item.action.replaceAll("_", " ")}{item.category !== "authentication" && item.category !== "administration" ? ` · ${item.category}` : ""}</td>
          <td><span className={`staff-status staff-status-${item.outcome === "success" ? "active" : "inactive"}`}>{item.outcome}</span></td>
          <td>{item.by_this_user ? "This user" : "An administrator or the system"}</td>
        </tr>)}</tbody>
      </table></div>}
    </section>
  </main>;
}
