import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { apiRequest, contentKinds, isContentKind, parsePage } from "../../../content-api";
import type { ContentEntry, ContentKind, ContentPage } from "../../../content-api";
import { deleteContent, saveContent } from "../actions";

export const metadata: Metadata = {
  title: "Website content | Sholit Technologies",
  robots: { index: false, follow: false },
};

const sectionTitles: Record<ContentKind, string> = {
  projects: "Project content",
  insights: "Blog & Insights",
  careers: "Careers",
};

function EntryForm({ kind, entry }: { kind: ContentKind; entry?: ContentEntry }) {
  return (
    <>
    <form className="sholit-admin-form" action={saveContent}>
      <input type="hidden" name="kind" value={kind} />
      <label>URL slug<input name="slug" defaultValue={entry?.slug} readOnly={!!entry} maxLength={100} required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
      <label>Title<input name="title" defaultValue={entry?.title} maxLength={160} required /></label>
      <label>Summary<textarea name="summary" defaultValue={entry?.summary} maxLength={500} required /></label>
      <label>Body<textarea name="body" defaultValue={entry?.body} maxLength={20000} rows={8} required /></label>
      <fieldset className="sholit-admin-translation"><legend>Amharic translation (optional)</legend>
        <label>Title in Amharic<input name="title_am" defaultValue={entry?.title_am ?? ""} maxLength={160} /></label>
        <label>Summary in Amharic<textarea name="summary_am" defaultValue={entry?.summary_am ?? ""} maxLength={500} /></label>
        <label>Body in Amharic<textarea name="body_am" defaultValue={entry?.body_am ?? ""} maxLength={20000} rows={8} /></label>
      </fieldset>
      <label className="sholit-admin-checkbox"><input name="published" type="checkbox" defaultChecked={entry?.published} />Publish on the website</label>
      <button className="sholit-admin-button is-primary" type="submit">Save entry</button>
    </form>
    {entry && <details className="sholit-admin-danger-zone"><summary>Delete entry permanently</summary>
    <p>This removes the entry from the content store. Existing job applications and resumes are kept.</p>
    <form className="sholit-admin-inline-form" action={deleteContent}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="slug" value={entry.slug} />
      <button className="sholit-admin-button is-danger" type="submit">Confirm permanent deletion</button>
    </form>
    </details>}
    </>
  );
}

export default async function ContentAdmin({ params, searchParams }: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<{ page?: string; saved?: string; deleted?: string; error?: string }>;
}) {
  const { kind } = await params;
  if (!isContentKind(kind)) notFound();
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const query = await searchParams;
  const page = parsePage(query.page);
  const response = await apiRequest(`/api/v1/admin/content/${kind}?page=${page}`, { headers: { Authorization: `Bearer ${token}` } });
  const entries = response?.ok ? await response.json() as ContentPage : undefined;

  return (
    <main id="main" className="sholit-admin-page">
      <header className="sholit-admin-page-heading">
        <div>
          <p className="sholit-admin-eyebrow">Website content</p>
          <h1>{sectionTitles[kind]}</h1>
          <p>Create, update, and publish content for the public website.</p>
        </div>
      </header>
      <nav className="sholit-admin-tabs" aria-label="Content sections">
        {contentKinds.map((item) => <Link key={item} href={`/admin/content/${item}`} aria-current={item === kind ? "page" : undefined}>{sectionTitles[item]}</Link>)}
      </nav>
      {query.saved && <p className="sholit-admin-notice" data-state="success" role="status">Entry saved.</p>}
      {query.deleted && <p className="sholit-admin-notice" data-state="success" role="status">Entry deleted.</p>}
      {query.error && <p className="sholit-admin-notice" data-state="error" role="alert">The entry could not be saved. Check your permissions and required fields.</p>}
      {!entries && <p className="sholit-admin-notice" data-state="error" role="alert">{response?.status === 403 ? "Your role does not allow editing this section." : "Content administration is unavailable."}</p>}
      {entries && (
        <section className="sholit-admin-panel" aria-label={`${sectionTitles[kind]} entries`}>
          <details className="sholit-admin-entry">
            <summary>Add an entry</summary>
            <EntryForm kind={kind} />
          </details>
          {entries.items.map((entry) => (
            <details className="sholit-admin-entry" key={entry.slug}>
              <summary>{entry.title} · {entry.published ? "Published" : "Draft"}</summary>
              <EntryForm kind={kind} entry={entry} />
            </details>
          ))}
          {entries.items.length === 0 && <p className="sholit-admin-empty">No entries in this section yet.</p>}
          <nav className="sholit-admin-pagination" aria-label="Content pages">
            {page > 1 && <Link className="sholit-admin-button" href={`?page=${page - 1}`}>Previous page</Link>}
            {entries.has_next_page && page < 10000 && <Link className="sholit-admin-button" href={`?page=${page + 1}`}>Next page</Link>}
          </nav>
        </section>
      )}
    </main>
  );
}
