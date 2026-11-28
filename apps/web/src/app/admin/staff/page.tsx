import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest } from "../../content-api";
import { changeStaffRole, inviteStaff } from "./actions";
import { ROLE_DETAILS, type StaffRole } from "./staff-roles";
import "./staff.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Staff Accounts | Sholit Technologies", robots: { index: false, follow: false } };

type StaffAccount = {
  id: string; email: string; role: StaffRole; status: "invited" | "active";
  last_sign_in_at: string | null; created_at: string | null; is_self: boolean;
};
type StaffPage = { items: StaffAccount[]; viewer_role: StaffRole; assignable_roles: StaffRole[] };
type Query = { invited?: string; updated?: string; removed?: string; error?: string };

const ERRORS: Record<string, string> = {
  permissions: "Your role can’t make that change. Only a super admin can grant or change administrator access, and nobody can change their own role.",
  exists: "An account with this email already exists. Change its role in the list below instead.",
  email: "Enter a valid email address and choose a role.",
  rate: "Too many invitations were sent recently. Try again in a few minutes.",
  session: "Your session expired. Sign in again.",
  unavailable: "The account service didn’t respond. Try again shortly.",
};

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "Africa/Addis_Ababa" });

function formatDate(value: string | null) {
  return value ? dateFormat.format(new Date(value)) : "—";
}

export default async function StaffAccountsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const query = await searchParams;
  const response = await apiRequest("/api/v1/admin/staff", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }, 12000);
  if (response?.status === 401) redirect("/admin");
  const data = response?.ok ? await response.json() as StaffPage : null;
  const unavailableMessage = response?.status === 403
    ? "Only admins and super admins can manage staff accounts."
    : response?.status === 503
      ? "Staff account management isn’t configured on the server yet. Add SUPABASE_SERVICE_ROLE_KEY to the API environment."
      : "The account service didn’t respond. Try again shortly.";

  const canManage = (account: StaffAccount) => !!data && !account.is_self
    && (data.viewer_role === "super_admin" || !["admin", "super_admin"].includes(account.role));
  const counts = data ? {
    total: data.items.length,
    admins: data.items.filter((item) => item.role === "admin" || item.role === "super_admin").length,
    pending: data.items.filter((item) => item.status === "invited").length,
  } : null;

  return <main className="sholit-staff">
    <header className="staff-heading">
      <div>
        <p className="staff-eyebrow">Access control</p>
        <h1>Staff accounts</h1>
        <p className="staff-muted">Invite team members and choose what each one can access. Invited people set their own password from the email link.</p>
      </div>
      <Link className="staff-button staff-button-quiet" href="/admin">Back to dashboard</Link>
    </header>

    {query.invited && <p className="staff-notice" role="status">Invitation sent to <strong>{query.invited}</strong>.</p>}
    {query.updated && <p className="staff-notice" role="status">Updated the role for <strong>{query.updated}</strong>.</p>}
    {query.removed && <p className="staff-notice" role="status">Removed staff access for <strong>{query.removed}</strong>.</p>}
    {query.error && <p className="staff-notice staff-notice-error" role="alert">{ERRORS[query.error] ?? ERRORS.unavailable}</p>}

    {!data || !counts ? <section className="staff-panel" role="alert">
      <h2>Staff accounts unavailable</h2>
      <p className="staff-muted">{unavailableMessage}</p>
    </section> : <>
      <section className="staff-metrics" aria-label="Staff summary">
        <article><span>Staff accounts</span><strong>{counts.total}</strong></article>
        <article><span>Admins and super admins</span><strong>{counts.admins}</strong></article>
        <article><span>Pending invitations</span><strong>{counts.pending}</strong></article>
      </section>

      <section className="staff-panel" aria-labelledby="invite-title">
        <div>
          <h2 id="invite-title">Invite a staff member</h2>
          <p className="staff-muted">{data.viewer_role === "super_admin"
            ? "As a super admin you can grant any role, including admin and super admin."
            : "Admins can invite staff below administrator level. Ask a super admin to grant admin access."}</p>
        </div>
        <form className="staff-invite" action={inviteStaff}>
          <label>Work email<input name="email" type="email" maxLength={254} autoComplete="off" placeholder="name@sholit.com" required /></label>
          <fieldset>
            <legend>Role</legend>
            <div className="staff-role-options">
              {data.assignable_roles.map((role, index) => <label className="staff-role-option" key={role}>
                <input type="radio" name="role" value={role} defaultChecked={index === data.assignable_roles.length - 1} required />
                <span><strong>{ROLE_DETAILS[role].label}</strong><small>{ROLE_DETAILS[role].description}</small></span>
              </label>)}
            </div>
          </fieldset>
          <button className="staff-button" type="submit">Send invitation</button>
        </form>
      </section>

      <section className="staff-panel" aria-labelledby="team-title">
        <h2 id="team-title">Team</h2>
        {data.items.length === 0 ? <p className="staff-muted">No staff accounts yet. Send the first invitation above.</p> : <div className="staff-table-wrap">
          <table>
            <thead><tr><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Last sign-in</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead>
            <tbody>
              {data.items.map((account) => <tr key={account.id}>
                <td>{account.email}{account.is_self && <span className="staff-you"> (you)</span>}</td>
                <td><span className={`staff-role staff-role-${account.role}`}>{ROLE_DETAILS[account.role].label}</span></td>
                <td><span className={`staff-status staff-status-${account.status}`}>{account.status === "active" ? "Active" : "Invited"}</span></td>
                <td>{formatDate(account.last_sign_in_at)}</td>
                <td>{canManage(account) ? <form className="staff-row-form" action={changeStaffRole}>
                  <input type="hidden" name="id" value={account.id} />
                  <input type="hidden" name="email" value={account.email} />
                  <label><span className="visually-hidden">New role for {account.email}</span>
                    <select name="role" defaultValue={account.role}>
                      {data.assignable_roles.map((role) => <option key={role} value={role}>{ROLE_DETAILS[role].label}</option>)}
                      <option value="remove">Remove staff access</option>
                    </select>
                  </label>
                  <button className="staff-button staff-button-quiet" type="submit">Save</button>
                </form> : <span className="staff-muted">{account.is_self ? "Your account" : "Super admin only"}</span>}</td>
              </tr>)}
            </tbody>
          </table>
        </div>}
      </section>
    </>}
  </main>;
}
