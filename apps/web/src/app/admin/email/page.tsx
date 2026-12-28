import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest } from "../../content-api";
import { sendTemplateTest } from "./actions";
import { Composer } from "./composer";
import "./email.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Email | Sholit Technologies", robots: { index: false, follow: false } };

type Template = { key: string; name: string; purpose: string; kind: "transactional" | "broadcast" };
type Overview = {
  configured: boolean;
  sender: string | null;
  provider: "smtp" | "resend" | null;
  reply_tracking_configured: boolean;
  templates: Template[];
};

export default async function EmailAdminPage({ searchParams }: {
  searchParams: Promise<{ tested?: string; sent?: string; failed?: string; error?: string }>;
}) {
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const query = await searchParams;
  const auth = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const response = await apiRequest("/api/v1/admin/email", { headers: auth }, 10000);
  if (response?.status === 401) redirect("/admin");
  const overview = response?.ok ? await response.json() as Overview : null;
  if (!overview) return <main className="shell section subpage"><h1>Email</h1>
    <p role="alert">{response?.status === 403 ? "Only admins and super admins can use email tools." : "The email service didn’t respond. Try again shortly."}</p></main>;

  const previews = await Promise.all(overview.templates.map(async (template) => {
    const result = await apiRequest("/api/v1/admin/email/preview", { method: "POST", headers: auth, body: JSON.stringify({ template: template.key }) }, 10000);
    return result?.ok ? await result.json() as { subject: string; html: string } : null;
  }));

  return <main className="shell section subpage email-admin">
    <Link href="/admin">Back to administration</Link>
    <h1>Email</h1>
    <p>Branded, professional emails for account security, visitor replies, announcements and newsletters, built to land in the inbox, not junk.</p>

    {query.tested && <p role="status" className="email-notice">Test email sent to <strong>{query.tested}</strong>. Check your inbox (and junk folder the first time).</p>}
    {query.sent && <p role="status" className="email-notice">Sent to {query.sent} {query.sent === "1" ? "person" : "people"}{query.failed && query.failed !== "0" ? `; ${query.failed} could not be delivered` : ""}.</p>}
    {query.error && <p role="alert" className="email-notice email-notice-error">{query.error.slice(0, 300)}</p>}

    <section className={`email-status ${overview.configured ? "is-on" : "is-off"}`} aria-labelledby="email-status-title">
      <h2 id="email-status-title">{overview.configured ? "Email is set up" : "Email is not set up yet"}</h2>
      {overview.configured ? <p>Messages are sent from <strong>{overview.sender}</strong> through {overview.provider === "smtp" ? "your mail server (SMTP)" : "Resend"}.{overview.provider === "smtp" && " Gmail allows about 500 emails a day; move to Resend with sholit.com before sending larger newsletters."}</p> : <>
        <p>Until this is done, password reset links, account emails and announcements can’t be sent. Previews below still work.</p>
        <h3>Quick start: a Gmail account</h3>
        <ol>
          <li>In the Gmail account, turn on 2-Step Verification, then create an <strong>App password</strong> (Google Account → Security → App passwords).</li>
          <li>On the server, add these lines to <code>/opt/sholit/.env</code>, then redeploy:
            <pre>{`SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=your-address@gmail.com
SMTP_PASSWORD=the 16-letter app password
SHOLIT_EMAIL_FROM=Sholit Technologies <your-address@gmail.com>
SHOLIT_NOTIFICATION_TO=where-staff-alerts-go@example.com`}</pre>
          </li>
        </ol>
        <h3>Best for the long run: Resend with sholit.com</h3>
        <ol>
          <li>Create a free account at <strong>resend.com</strong> and add the domain <strong>sholit.com</strong>.</li>
          <li>Add the DNS records Resend shows (SPF, DKIM and a DMARC record) where sholit.com’s DNS is managed, then press “Verify”. These records are what keep your mail out of junk folders.</li>
          <li>Create an API key with “Sending access”.</li>
          <li>On the server, add these lines to <code>/opt/sholit/.env</code>, then redeploy:
            <pre>{`RESEND_API_KEY=re_…your key…
SHOLIT_EMAIL_FROM=Sholit Technologies <info@sholit.com>
SHOLIT_EMAIL_REPLY_TO=info@sholit.com
SHOLIT_NOTIFICATION_TO=you@sholit.com`}</pre>
          </li>
        </ol>
        <p>Gmail is fine to start with, but it limits sending to about 500 emails a day and mail comes from the Gmail address, not @sholit.com.</p>
      </>}
    </section>

    <section className={`email-status ${overview.reply_tracking_configured ? "is-on" : "is-off"}`} aria-labelledby="reply-tracking-title">
      <h2 id="reply-tracking-title">Inquiry reply tracking</h2>
      {overview.reply_tracking_configured ? (
        <p>Reply tracking is configured. Replies to messages sent from an inquiry will appear in that inquiry. Make sure Resend is receiving mail for the configured domain and has an <code>email.received</code> webhook pointing to <code>https://your-api-host/api/v1/webhooks/resend</code>.</p>
      ) : (
        <>
          <p>Incoming replies are not being tracked yet. In Resend, enable Receiving with a Resend-provided receiving domain or a custom domain with its required MX record. Set these API environment variables, then redeploy:</p>
          <pre>{`SHOLIT_EMAIL_INBOUND_DOMAIN=your-resend-receiving-domain
RESEND_WEBHOOK_SECRET=whsec_...
SHOLIT_NOTIFICATION_TO=your-team-inbox@example.com`}</pre>
          <p>In Resend → Webhooks, create an <code>email.received</code> webhook at <code>https://your-api-host/api/v1/webhooks/resend</code>. Use that webhook’s signing secret for <code>RESEND_WEBHOOK_SECRET</code>. Set <code>SHOLIT_NOTIFICATION_TO</code> to the staff mailbox that should receive reply alerts. Replies and their history will then show under the matching inquiry.</p>
        </>
      )}
    </section>

    <section id="compose" aria-labelledby="compose-title">
      <h2 id="compose-title">Write an announcement or newsletter</h2>
      <Composer configured={overview.configured} canSend />
    </section>

    <section aria-labelledby="templates-title">
      <h2 id="templates-title">Templates</h2>
      <p>These are sent automatically when something happens, such as a password reset or a new inquiry. Send yourself a test to see one in a real inbox.</p>
      <div className="email-gallery">
        {overview.templates.map((template, index) => <article key={template.key} className="email-template-card">
          <header>
            <span className={`email-kind email-kind-${template.kind}`}>{template.kind === "broadcast" ? "Broadcast" : "Automatic"}</span>
            <h3>{template.name}</h3>
            <p>{template.purpose}</p>
            <p className="email-template-subject"><span>Subject:</span> {previews[index]?.subject ?? "…"}</p>
          </header>
          {previews[index] && <iframe title={`${template.name} preview`} sandbox="" srcDoc={previews[index]?.html} className="email-template-frame" loading="lazy" />}
          <form action={sendTemplateTest}>
            <input type="hidden" name="template" value={template.key} />
            <button className="button button-secondary" type="submit" disabled={!overview.configured}>Send me a test</button>
          </form>
        </article>)}
      </div>
    </section>
  </main>;
}
