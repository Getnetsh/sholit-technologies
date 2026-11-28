import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { apiRequest, contentKinds, isContentKind, parsePage } from "../../../content-api";
import type { ContentEntry, ContentKind, ContentPage } from "../../../content-api";
import { deleteContent, saveContent } from "../actions";

function EntryForm({ kind, entry }: { kind: ContentKind; entry?: ContentEntry }) {
  return (
    <>
    <form className="inquiry-form" action={saveContent}>
      <input type="hidden" name="kind" value={kind} />
      <label>URL slug<input name="slug" defaultValue={entry?.slug} readOnly={!!entry} maxLength={100} required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
      <label>Title<input name="title" defaultValue={entry?.title} maxLength={160} required /></label>
      <label>Summary<textarea name="summary" defaultValue={entry?.summary} maxLength={500} required /></label>
      <label>Body<textarea name="body" defaultValue={entry?.body} maxLength={20000} rows={8} required /></label>
      <fieldset className="inquiry-form"><legend>Amharic translation (optional)</legend>
        <label>Title in Amharic<input name="title_am" defaultValue={entry?.title_am ?? ""} maxLength={160} /></label>
        <label>Summary in Amharic<textarea name="summary_am" defaultValue={entry?.summary_am ?? ""} maxLength={500} /></label>
        <label>Body in Amharic<textarea name="body_am" defaultValue={entry?.body_am ?? ""} maxLength={20000} rows={8} /></label>
      </fieldset>
      <label className="consent"><input name="published" type="checkbox" defaultChecked={entry?.published} />Publish on the website</label>
      <button className="button" type="submit">Save entry</button>
    </form>
    {entry && <details className="page-details"><summary>Delete entry permanently</summary>
    <p>This removes the entry from the content store. Existing job applications and resumes are kept.</p>
    <form action={deleteContent}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="slug" value={entry.slug} />
      <button className="button button-secondary" type="submit">Confirm permanent deletion</button>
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
    <main id="main" className="shell section subpage">
      <Link href="/admin">Back to administration</Link>
      <h1>Content publishing</h1>
      <nav className="form-actions" aria-label="Content sections">
        {contentKinds.map((item) => <Link key={item} href={`/admin/content/${item}`} aria-current={item === kind ? "page" : undefined}>{item}</Link>)}
      </nav>
      {query.saved && <p role="status">Entry saved.</p>}
      {query.deleted && <p role="status">Entry deleted.</p>}
      {query.error && <p role="alert">The entry could not be saved. Check your permissions and required fields.</p>}
      {!entries && <p role="alert">{response?.status === 403 ? "Your role does not allow editing this section." : "Content administration is unavailable."}</p>}
      {entries && (
        <div className="page-details">
          <details className="service"><summary>Add an entry</summary><EntryForm kind={kind} /></details>
          {entries.items.map((entry) => (
            <details className="service" key={entry.slug}>
              <summary>{entry.title} · {entry.published ? "Published" : "Draft"}</summary>
              <EntryForm kind={kind} entry={entry} />
            </details>
          ))}
          <nav className="form-actions" aria-label="Content pages">
            {page > 1 && <Link href={`?page=${page - 1}`}>Previous page</Link>}
            {entries.has_next_page && page < 10000 && <Link href={`?page=${page + 1}`}>Next page</Link>}
          </nav>
        </div>
      )}
    </main>
  );
}
