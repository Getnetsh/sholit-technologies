import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest } from "../../content-api";
import { changeStaffRole, createPasswordAccount, inviteStaff, updatePasswordAccount } from "./actions";
import { ROLE_DETAILS, type StaffRole } from "./staff-roles";
import "./staff.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Staff Accounts | Sholit Technologies", robots: { index: false, follow: false } };

type InvitedAccount = {
  id: string; email: string; role: StaffRole; status: "invited" | "active";
  last_sign_in_at: string | null; created_at: string | null; is_self: boolean;
};
type PasswordAccount = {
  id: string; email: string; name: string | null; role: StaffRole; active: boolean; must_change_password: boolean;
  last_sign_in_at: string | null; created_at: string; is_self: boolean;
  failed_attempts: number; locked_until: string | null; active_sessions: number;
};
type Listing<T> = { items: T[]; viewer_role: StaffRole; assignable_roles: StaffRole[] };
type Query = Partial<Record<"invited" | "created" | "updated" | "removed" | "reset" | "deactivated" | "activated" | "error" | "q", string>>;

const ERRORS: Record<string, string> = {
  permissions: "Your role can’t make that change. Only a super admin can grant or change administrator access, and nobody can change their own role or deactivate themselves.",
  exists: "An account with this email already exists. Change it in the list below instead.",
  email: "Enter a valid email address and choose a role.",
  password: "Use a temporary password of at least 12 characters.",
  details: "Check the email address and use a temporary password of at least 12 characters.",
  rate: "Too many requests were sent recently. Try again in a few minutes.",
  session: "Your session expired. Sign in again.",
  unavailable: "The account service didn’t respond. Try again shortly.",
};

const NOTICES: [keyof Query, string][] = [
  ["created", "Created a password account for {}. Share the temporary password with them privately; they’ll choose their own when they first sign in."],
  ["invited", "Invitation sent to {}."],
  ["updated", "Updated the role for {}."],
  ["removed", "Removed staff access for {}."],
  ["reset", "Set a temporary password for {} and signed them out everywhere. They’ll choose a new password when they sign in."],
  ["deactivated", "Deactivated {}. They can no longer sign in."],
  ["activated", "Reactivated {}."],
];

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "Africa/Addis_Ababa" });
const formatDate = (value: string | null) => value ? dateFormat.format(new Date(value)) : "Never";

function RoleOptions({ roles, name = "role", defaultRole }: { roles: StaffRole[]; name?: string; defaultRole: StaffRole }) {
  return <div className="staff-role-options">
    {roles.map((role) => <label className="staff-role-option" key={role}>
      <input type="radio" name={name} value={role} defaultChecked={role === defaultRole} required />
      <span><strong>{ROLE_DETAILS[role].label}</strong><small>{ROLE_DETAILS[role].description}</small></span>
    </label>)}
  </div>;
}

export default async function StaffAccountsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const query = await searchParams;
  const auth = { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" as const };
  const [loginsResponse, invitesResponse] = await Promise.all([
    apiRequest("/api/v1/admin/staff-logins", auth, 12000),
    apiRequest("/api/v1/admin/staff", auth, 12000),
  ]);
  if (loginsResponse?.status === 401) redirect("/admin");
  const logins = loginsResponse?.ok ? await loginsResponse.json() as Listing<PasswordAccount> : null;
  // Email invitations only work when Supabase is configured on the server.
  const invites = invitesResponse?.ok ? await invitesResponse.json() as Listing<InvitedAccount> : null;

  const viewerRole = logins?.viewer_role;
  const roles = logins?.assignable_roles ?? [];
  const defaultRole = roles[roles.length - 1] ?? "employee";
  const canManage = (account: { role: StaffRole; is_self: boolean }) => !!viewerRole && !account.is_self
    && (viewerRole === "super_admin" || !["admin", "super_admin"].includes(account.role));
  const all = [...(logins?.items ?? []), ...(invites?.items ?? [])];
  const notice = NOTICES.find(([key]) => query[key]);

  return <main className="sholit-staff">
    <header className="staff-heading">
      <div>
        <p className="staff-eyebrow">Access control</p>
        <h1>Staff accounts</h1>
        <p className="staff-muted">Add team members with an email and a temporary password, and choose what each one can access.</p>
      </div>
      <Link className="staff-button staff-button-quiet" href="/admin">Back to dashboard</Link>
    </header>

    {notice && <p className="staff-notice" role="status">{notice[1].split("{}")[0]}<strong>{query[notice[0]]}</strong>{notice[1].split("{}")[1]}</p>}
    {query.error && <p className="staff-notice staff-notice-error" role="alert">{ERRORS[query.error] ?? ERRORS.unavailable}</p>}

    {!logins ? <section className="staff-panel" role="alert">
      <h2>Staff accounts unavailable</h2>
      <p className="staff-muted">{loginsResponse?.status === 403 ? "Only admins and super admins can manage staff accounts." : "The account service didn’t respond. Try again shortly."}</p>
    </section> : <>
      <section className="staff-metrics" aria-label="Staff summary">
        <article><span>Staff accounts</span><strong>{all.length}</strong></article>
        <article><span>Admins and super admins</span><strong>{all.filter((item) => item.role === "admin" || item.role === "super_admin").length}</strong></article>
        <article><span>Waiting to set their password</span><strong>{logins.items.filter((item) => item.active && item.must_change_password).length + (invites?.items.filter((item) => item.status === "invited").length ?? 0)}</strong></article>
      </section>

      <section className="staff-panel" aria-labelledby="create-title">
        <div>
          <h2 id="create-title">Add a staff member</h2>
          <p className="staff-muted">{viewerRole === "super_admin"
            ? "As a super admin you can grant any role, including admin and super admin."
            : "Admins can add staff below administrator level. Ask a super admin to grant admin access."} Give them the temporary password privately. They must choose their own password the first time they sign in.</p>
        </div>
        <form className="staff-invite" action={createPasswordAccount}>
          <div className="staff-invite-grid">
            <label>Full name<input name="name" type="text" maxLength={120} autoComplete="off" placeholder="Optional" /></label>
            <label>Work email<input name="email" type="email" maxLength={254} autoComplete="off" placeholder="name@sholit.com" required /></label>
            <label>Temporary password<input name="password" type="password" minLength={12} maxLength={1024} autoComplete="new-password" placeholder="At least 12 characters" required /></label>
          </div>
          <fieldset>
            <legend>Role</legend>
            <RoleOptions roles={roles} defaultRole={defaultRole} />
          </fieldset>
          <button className="staff-button" type="submit">Create account</button>
        </form>
      </section>

      <section className="staff-panel" aria-labelledby="team-title">
        <div className="staff-team-heading">
          <h2 id="team-title">All users</h2>
          <form method="get" className="staff-search" role="search">
            <label><span className="visually-hidden">Search users</span><input name="q" type="search" defaultValue={query.q ?? ""} maxLength={100} placeholder="Search name or email" /></label>
            <button className="staff-button staff-button-quiet" type="submit">Search</button>
          </form>
        </div>
        {logins.items.length === 0 ? <p className="staff-muted">No password accounts yet. Add the first one above.</p> : <div className="staff-table-wrap">
          <table>
            <thead><tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Last sign-in</th><th scope="col">Signed in on</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead>
            <tbody>
              {logins.items.filter((account) => !query.q || `${account.name ?? ""} ${account.email}`.toLowerCase().includes(query.q.toLowerCase().trim())).map((account) => <tr key={account.id}>
                <td><Link className="staff-user-link" href={`/admin/staff/${account.id}`}><strong>{account.name ?? account.email}</strong></Link>{account.is_self && <span className="staff-you"> (you)</span>}{account.name && <><br /><span className="staff-subtle-link">{account.email}</span></>}</td>
                <td><span className={`staff-role staff-role-${account.role}`}>{ROLE_DETAILS[account.role].label}</span></td>
                <td>{!account.active ? <span className="staff-status staff-status-inactive">Deactivated</span>
                  : account.locked_until ? <span className="staff-status staff-status-inactive">Locked</span>
                  : account.must_change_password ? <span className="staff-status staff-status-invited">Temporary password</span>
                    : <span className="staff-status staff-status-active">Active</span>}</td>
                <td>{formatDate(account.last_sign_in_at)}</td>
                <td>{account.active_sessions} {account.active_sessions === 1 ? "device" : "devices"}</td>
                <td>{canManage(account) ? <div className="staff-actions">
                  <Link className="staff-button" href={`/admin/staff/${account.id}`}>Details</Link>
                  <form className="staff-row-form" action={updatePasswordAccount}>
                    <input type="hidden" name="id" value={account.id} />
                    <input type="hidden" name="email" value={account.email} />
                    <input type="hidden" name="intent" value="role" />
                    <label><span className="visually-hidden">New role for {account.email}</span>
                      <select name="role" defaultValue={account.role}>
                        {roles.map((role) => <option key={role} value={role}>{ROLE_DETAILS[role].label}</option>)}
                      </select>
                    </label>
                    <button className="staff-button staff-button-quiet" type="submit">Save</button>
                  </form>
                  <form action={updatePasswordAccount}>
                    <input type="hidden" name="id" value={account.id} />
                    <input type="hidden" name="email" value={account.email} />
                    <input type="hidden" name="intent" value={account.active ? "deactivate" : "activate"} />
                    <button className="staff-button staff-button-quiet" type="submit">{account.active ? "Deactivate" : "Reactivate"}</button>
                  </form>
                  <details className="staff-reset">
                    <summary>Reset password</summary>
                    <form action={updatePasswordAccount}>
                      <input type="hidden" name="id" value={account.id} />
                      <input type="hidden" name="email" value={account.email} />
                      <input type="hidden" name="intent" value="password" />
                      <label><span className="visually-hidden">Temporary password for {account.email}</span>
                        <input name="password" type="password" minLength={12} maxLength={1024} autoComplete="new-password" placeholder="New temporary password" required />
                      </label>
                      <button className="staff-button" type="submit">Set</button>
                    </form>
                  </details>
                </div> : <span className="staff-muted"><Link href={`/admin/staff/${account.id}`}>View details</Link></span>}</td>
              </tr>)}
            </tbody>
          </table>
        </div>}
      </section>

      {invites && <section className="staff-panel" aria-labelledby="invite-title">
        <div>
          <h2 id="invite-title">Email invitations</h2>
          <p className="staff-muted">Alternatively, invite someone by email. They set their own password from the link.</p>
        </div>
        <form className="staff-invite" action={inviteStaff}>
          <label>Work email<input name="email" type="email" maxLength={254} autoComplete="off" placeholder="name@sholit.com" required /></label>
          <fieldset>
            <legend>Role</legend>
            <RoleOptions roles={invites.assignable_roles} name="role" defaultRole={invites.assignable_roles[invites.assignable_roles.length - 1] ?? "employee"} />
          </fieldset>
          <button className="staff-button" type="submit">Send invitation</button>
        </form>
        {invites.items.length > 0 && <div className="staff-table-wrap">
          <table>
            <thead><tr><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Last sign-in</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead>
            <tbody>
              {invites.items.map((account) => <tr key={account.id}>
                <td>{account.email}{account.is_self && <span className="staff-you"> (you)</span>}</td>
                <td><span className={`staff-role staff-role-${account.role}`}>{ROLE_DETAILS[account.role].label}</span></td>
                <td><span className={`staff-status staff-status-${account.status}`}>{account.status === "active" ? "Active" : "Invited"}</span></td>
                <td>{formatDate(account.last_sign_in_at)}</td>
                <td>{canManage(account) ? <form className="staff-row-form" action={changeStaffRole}>
                  <input type="hidden" name="id" value={account.id} />
                  <input type="hidden" name="email" value={account.email} />
                  <label><span className="visually-hidden">New role for {account.email}</span>
                    <select name="role" defaultValue={account.role}>
                      {invites.assignable_roles.map((role) => <option key={role} value={role}>{ROLE_DETAILS[role].label}</option>)}
                      <option value="remove">Remove staff access</option>
                    </select>
                  </label>
                  <button className="staff-button staff-button-quiet" type="submit">Save</button>
                </form> : <span className="staff-muted">{account.is_self ? "Your account" : "Super admin only"}</span>}</td>
              </tr>)}
            </tbody>
          </table>
        </div>}
      </section>}
    </>}
  </main>;
}
