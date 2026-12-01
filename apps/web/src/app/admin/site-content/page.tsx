import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest } from "../../content-api";
import { copySections, type CopyOverride } from "../../site-copy";
import { getStaffSession } from "../session-verification";
import { resetSiteBlock, saveSiteBlock } from "./actions";
import "../staff/staff.css";
import "./site-content.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Site Content | Sholit Technologies", robots: { index: false, follow: false } };

const EDITORS = new Set(["super_admin", "admin", "content_editor"]);
type Query = { saved?: string; reset?: string; error?: string; block?: string; open?: string };

export default async function SiteContentPage({ searchParams }: { searchParams: Promise<Query> }) {
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const session = await getStaffSession();
  const query = await searchParams;
  const canEdit = !!session && EDITORS.has(session.role);
  const response = canEdit ? await apiRequest("/api/v1/site-blocks", { cache: "no-store" }) : null;
  const overrides = new Map<string, CopyOverride>(
    response?.ok ? ((await response.json()) as { items: CopyOverride[] }).items.map((item) => [item.key, item]) : [],
  );
  const blockCount = copySections.reduce((total, section) => total + section.blocks.length, 0);
  const hiddenCount = [...overrides.values()].filter((item) => item.hidden).length;

  return <main className="sholit-staff site-content-admin">
    <header className="staff-heading">
      <div>
        <p className="staff-eyebrow">Administration / Website</p>
        <h1>Site content</h1>
        <p className="staff-muted">Edit the English and Amharic text on public pages. Hide a block to remove it from the site, or reset it to restore the original text. Changes appear on the live site right away.</p>
      </div>
      <Link className="staff-button staff-button-quiet" href="/admin">Back to dashboard</Link>
    </header>

    {canEdit && response?.ok && (
      <section className="sholit-admin-stat-grid site-content-stats" aria-label="Site content summary">
        {[
          ["Sections", copySections.length],
          ["Editable blocks", blockCount],
          ["Customized", overrides.size],
          ["Hidden", hiddenCount],
        ].map(([label, amount]) => (
          <article className="sholit-admin-stat" key={label}>
            <span>{label}</span>
            <strong>{amount}</strong>
          </article>
        ))}
      </section>
    )}

    {query.saved && <p className="staff-notice" role="status">Saved <strong>{query.block}</strong>.</p>}
    {query.reset && <p className="staff-notice" role="status">Restored the original text for <strong>{query.block}</strong>.</p>}
    {query.error && <p className="staff-notice staff-notice-error" role="alert">{query.error === "permissions" ? "Your role can’t edit site content. Ask an admin or content editor." : query.error === "session" ? "Your session expired. Sign in again." : "The change couldn’t be saved. Try again shortly."}</p>}

    {!canEdit ? <section className="staff-panel" role="alert"><h2>Site content unavailable</h2><p className="staff-muted">Only super admins, admins and content editors can edit site content.</p></section> : <>
      {!response?.ok && <p className="staff-notice staff-notice-error" role="alert">Saved changes couldn’t be loaded, so the original text is shown. Try again shortly before editing.</p>}
      <nav className="site-content-jump" aria-label="Sections">
        {copySections.map((section) => {
          const edited = section.blocks.filter((block) => overrides.has(block.key)).length;
          return <a key={section.id} href={`#section-${section.id}`}><span>{section.title}</span>{edited > 0 && <span>{edited} edited</span>}</a>;
        })}
      </nav>

      {copySections.map((section) => <details className="staff-panel site-content-section" id={`section-${section.id}`} key={section.id} open={query.open === section.id || undefined}>
        <summary>
          <span>
            <strong>{section.title}</strong>
            <small>{section.description}</small>
          </span>
          <span className="site-content-count">{section.blocks.length} blocks</span>
        </summary>
        <div className="site-content-blocks">
          {section.blocks.map((block) => {
            const override = overrides.get(block.key);
            const english = override?.text_en ?? block.en;
            const amharic = override?.text_am ?? block.am;
            const Field = block.multiline ? "textarea" : "input";
            const fieldsDisabled = !response?.ok;
            return <form className={`site-content-block${override?.hidden ? " is-hidden" : ""}`} id={block.key} key={block.key} action={saveSiteBlock}>
              <input type="hidden" name="key" value={block.key} />
              <input type="hidden" name="section" value={section.id} />
              <div className="site-content-block-head">
                <h3>{block.label}</h3>
                <span>{override?.hidden && <em className="staff-status staff-status-invited">Hidden</em>}{override && !override.hidden && <em className="staff-status staff-status-active">Edited</em>}</span>
              </div>
              <div className="site-content-fields">
                <label>English<Field name="text_en" defaultValue={english} maxLength={4000} disabled={fieldsDisabled} {...(block.multiline ? { rows: 3 } : {})} /></label>
                <label lang="am">አማርኛ<Field name="text_am" defaultValue={amharic} maxLength={4000} disabled={fieldsDisabled} {...(block.multiline ? { rows: 3 } : {})} /></label>
              </div>
              <div className="site-content-actions">
                <label className="site-content-hide"><input type="checkbox" name="hidden" defaultChecked={override?.hidden} disabled={fieldsDisabled} />Hide on the website</label>
                <button className="staff-button" type="submit" disabled={fieldsDisabled}>Save</button>
                {override && <button className="staff-button staff-button-quiet" type="submit" formAction={resetSiteBlock} disabled={fieldsDisabled}>Reset to original</button>}
              </div>
            </form>;
          })}
        </div>
      </details>)}
    </>}
  </main>;
}
