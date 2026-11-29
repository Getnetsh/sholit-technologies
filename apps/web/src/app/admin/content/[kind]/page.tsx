import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { apiRequest, cardColors, cardIcons, contentKinds, isContentKind, parsePage, projectCategories } from "../../../content-api";
import type { ContentEntry, ContentKind, ContentPage } from "../../../content-api";
import { deleteContent, saveContent } from "../actions";
import { HomeIcon } from "../../../home-icon";
import "../../products/products-admin.css";

function ProjectCardFields({ entry }: { entry?: ContentEntry }) {
  return <>
    <fieldset><legend>Project card</legend>
      <label>Show under<select name="section" defaultValue={entry?.section ?? "case_study"}>
        <option value="case_study">Published case studies</option>
        <option value="concept">Concept portfolio</option>
      </select></label>
      <label>Label above the title (for example the sector)<input name="card_label" defaultValue={entry?.card_label ?? ""} maxLength={80} placeholder="Healthcare" /></label>
      <label lang="am">Label in Amharic<input name="card_label_am" defaultValue={entry?.card_label_am ?? ""} maxLength={80} /></label>
      <fieldset><legend>Filters this project appears under</legend>
        {projectCategories.map(([key, label]) => <label className="consent" key={key}><input type="checkbox" name="categories" value={key} defaultChecked={entry?.categories?.includes(key)} />{label}</label>)}
      </fieldset>
      <label>Technologies, one per line<textarea name="technologies" defaultValue={entry?.technologies?.join("\n") ?? ""} rows={3} maxLength={600} /></label>
      <label>Card button link<input name="link_url" defaultValue={entry?.link_url ?? ""} maxLength={500} placeholder="Empty = the project’s own page, or /services/… or https://…" /></label>
      <label>Card button text<input name="link_label" defaultValue={entry?.link_label ?? ""} maxLength={80} placeholder="Read case study" /></label>
      <label lang="am">Card button text in Amharic<input name="link_label_am" defaultValue={entry?.link_label_am ?? ""} maxLength={80} /></label>
      <label>Position in the list (lower shows first)<input name="sort_order" type="number" min={0} max={100000} defaultValue={entry?.sort_order ?? 0} /></label>
    </fieldset>
    <fieldset><legend>Card look</legend>
      <fieldset className="project-icon-picker"><legend>Icon</legend>
        {cardIcons.map((icon) => <label key={icon} title={icon}><input type="radio" name="icon" value={icon} defaultChecked={(entry?.icon ?? "code") === icon} /><HomeIcon name={icon} /><span className="visually-hidden">{icon}</span></label>)}
      </fieldset>
      <label>Colour style<select name="card_color" defaultValue={entry?.card_color ?? "indigo"}>
        {cardColors.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <div className="product-colour-field">
        <label>Or a custom background colour<input name="card_background" type="color" defaultValue={entry?.card_background ?? "#142977"} /></label>
        <label className="consent"><input name="card_background_default" type="checkbox" defaultChecked={!entry?.card_background} />Use the colour style above</label>
      </div>
      <fieldset className="product-image-field"><legend>Card picture (optional, replaces the icon)</legend>
        <div className="product-image-preview">{entry?.image_url ? <img src={entry.image_url} alt="" /> : <span>No picture</span>}</div>
        <div>
          <label>Upload a picture<input name="image_file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" /></label>
          <label>Or picture address<input name="image_url" defaultValue={entry?.image_url ?? ""} maxLength={500} /></label>
          <small>PNG, JPEG, WebP or GIF, up to 5 MB. Clear the address to remove the picture.</small>
        </div>
      </fieldset>
    </fieldset>
  </>;
}

function EntryForm({ kind, entry }: { kind: ContentKind; entry?: ContentEntry }) {
  return (
    <>
    <form className="inquiry-form product-admin-form" action={saveContent}>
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
      {kind === "projects" && <ProjectCardFields entry={entry} />}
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
  searchParams: Promise<{ page?: string; saved?: string; deleted?: string; error?: string; reason?: string }>;
}) {
  const { kind } = await params;
  if (!isContentKind(kind)) notFound();
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const query = await searchParams;
  const page = parsePage(query.page);
  const response = await apiRequest(`/api/v1/admin/content/${kind}?page=${page}&page_size=${kind === "projects" ? 100 : 20}`, { headers: { Authorization: `Bearer ${token}` } });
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
      {query.error && <p role="alert">The entry was not saved. {query.reason ?? "Check your permissions and required fields."}</p>}
      {!entries && <p role="alert">{response?.status === 403 ? "Your role does not allow editing this section." : "Content administration is unavailable."}</p>}
      {entries && (
        <div className="page-details">
          <details className="service"><summary>Add an entry</summary><EntryForm kind={kind} /></details>
          {entries.items.map((entry) => (
            <details className="service" key={entry.slug}>
              <summary>{entry.title} · {entry.published ? "Published" : "Draft"}{kind === "projects" ? ` · ${entry.section === "concept" ? "Concept" : "Case study"}` : ""}</summary>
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
