import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { apiRequest, cardColors, cardIcons, contentKinds, isContentKind, parsePage, projectCategories } from "../../../content-api";
import type { ContentEntry, ContentKind, ContentPage } from "../../../content-api";
import { deleteContent, saveContent } from "../actions";
import { employmentTypes, workplaceTypes } from "../../../job-posting";
import { jobApplicationHref } from "../../../job-application-link";
import { HomeIcon } from "../../../home-icon";
import RichTextEditor from "../rich-text-editor";
import "./content-admin.css";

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
      <fieldset className="sholit-admin-icon-picker"><legend>Icon</legend>
        {cardIcons.map((icon) => <label key={icon} title={icon}><input type="radio" name="icon" value={icon} defaultChecked={(entry?.icon ?? "code") === icon} /><HomeIcon name={icon} /><span className="visually-hidden">{icon}</span></label>)}
      </fieldset>
      <label>Colour style<select name="card_color" defaultValue={entry?.card_color ?? "indigo"}>
        {cardColors.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <div className="sholit-admin-colour-field">
        <label>Or a custom background colour<input name="card_background" type="color" defaultValue={entry?.card_background ?? "#142977"} /></label>
        <label className="consent"><input name="card_background_default" type="checkbox" defaultChecked={!entry?.card_background} />Use the colour style above</label>
      </div>
      <fieldset className="sholit-admin-image-field"><legend>Card picture (optional, replaces the icon)</legend>
        <div className="sholit-admin-image-preview">{entry?.image_url ? <img src={entry.image_url} alt="" /> : <span>No picture</span>}</div>
        <div>
          <label>Upload a picture<input name="image_file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" /></label>
          <label>Or picture address<input name="image_url" defaultValue={entry?.image_url ?? ""} maxLength={500} /></label>
          <small>PNG, JPEG, WebP or GIF, up to 5 MB. Clear the address to remove the picture.</small>
        </div>
      </fieldset>
    </fieldset>
  </>;
}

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
    <form className="sholit-admin-form sholit-admin-editor-form" action={saveContent}>
      <input type="hidden" name="kind" value={kind} />
      <label>URL slug<input name="slug" defaultValue={entry?.slug} readOnly={!!entry} maxLength={100} required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
      <label>Title<input name="title" defaultValue={entry?.title} maxLength={160} required /></label>
      <label>Summary<textarea name="summary" defaultValue={entry?.summary} maxLength={500} required /></label>
      {kind === "careers" ? (
        <RichTextEditor
          name="body"
          label="Job description"
          defaultValue={entry?.body ?? ""}
          lang="en"
          required
          placeholder="Outline responsibilities, qualifications, tech stack, and benefits…"
        />
      ) : (
        <label>Body
          <textarea name="body" defaultValue={entry?.body} maxLength={20000} rows={8} required />
        </label>
      )}
      <fieldset className="sholit-admin-translation"><legend>Amharic translation (optional)</legend>
        <label>Title in Amharic<input name="title_am" defaultValue={entry?.title_am ?? ""} maxLength={160} /></label>
        <label>Summary in Amharic<textarea name="summary_am" defaultValue={entry?.summary_am ?? ""} maxLength={500} /></label>
        {kind === "careers" ? (
          <RichTextEditor
            name="body_am"
            label="Body in Amharic"
            defaultValue={entry?.body_am ?? ""}
            lang="am"
            placeholder="የሥራ ኃላፊነቶችን፣ መስፈርቶችን እና ዝርዝሮችን በአማርኛ ይጻፉ…"
          />
        ) : (
          <label>Body in Amharic<textarea name="body_am" defaultValue={entry?.body_am ?? ""} maxLength={20000} rows={8} /></label>
        )}
      </fieldset>
      {kind === "projects" && <ProjectCardFields entry={entry} />}
      {kind === "careers" && (
        <fieldset className="sholit-admin-translation">
          <legend>Job details</legend>
          <label>Location<input name="job_location" defaultValue={entry?.job_location ?? ""} maxLength={120} placeholder="Addis Ababa, Ethiopia" /></label>
          <label>Location in Amharic<input lang="am" name="job_location_am" defaultValue={entry?.job_location_am ?? ""} maxLength={120} /></label>
          <label>Employment type
            <select name="employment_type" defaultValue={entry?.employment_type ?? ""}>
              <option value="">Select employment type</option>
              {Object.entries(employmentTypes).map(([key, labels]) => <option key={key} value={key}>{labels.en}</option>)}
            </select>
          </label>
          <label>Work arrangement
            <select name="workplace_type" defaultValue={entry?.workplace_type ?? ""}>
              <option value="">Select work arrangement</option>
              {Object.entries(workplaceTypes).map(([key, labels]) => <option key={key} value={key}>{labels.en}</option>)}
            </select>
          </label>
          <label>Expiry date (inclusive)
            <input name="expires_on" type="date" defaultValue={entry?.expires_on ?? ""} />
            <small>The job remains open through this date, then is removed from public listings and applications close.</small>
          </label>
        </fieldset>
      )}
      <label className="sholit-admin-checkbox"><input name="published" type="checkbox" defaultChecked={entry?.published} />Publish on the website</label>
      <button className="sholit-admin-button is-primary" type="submit">{kind === "careers" ? "Save job" : "Save entry"}</button>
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
  searchParams: Promise<{ page?: string; saved?: string; job?: string; deleted?: string; error?: string; reason?: string }>;
}) {
  const { kind } = await params;
  if (!isContentKind(kind)) notFound();
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const query = await searchParams;
  const savedJob = kind === "careers" && typeof query.job === "string" &&
    query.job.length <= 100 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(query.job) ? query.job : undefined;
  const page = parsePage(query.page);
  const response = await apiRequest(`/api/v1/admin/content/${kind}?page=${page}&page_size=${kind === "projects" ? 100 : 20}`, { headers: { Authorization: `Bearer ${token}` } });
  const entries = response?.ok ? await response.json() as ContentPage : undefined;
  const projectStats = kind === "projects" && entries
    ? [
        ["Projects on this page", entries.items.length],
        ["Published", entries.items.filter((entry) => entry.published).length],
        ["Case studies", entries.items.filter((entry) => entry.section !== "concept").length],
        ["Concepts", entries.items.filter((entry) => entry.section === "concept").length],
      ]
    : [];

  return (
    <main
      id="main"
      className={`sholit-admin-page content-admin-page${kind === "projects" ? " is-project-content" : ""}`}
    >
      <header className="sholit-admin-page-heading">
        <div>
          <p className="sholit-admin-eyebrow">
            {kind === "projects" ? "Website / Project portfolio" : "Website content"}
          </p>
          <h1>{sectionTitles[kind]}</h1>
          <p>
            {kind === "projects"
              ? "Manage the case studies and portfolio cards shown on your public Projects page."
              : "Create, update, and publish content for the public website."}
          </p>
        </div>
        {kind === "projects" && entries && (
          <details className="project-content-create">
            <summary className="sholit-admin-button is-primary">
              Add project
            </summary>
            <div className="sholit-admin-popover project-content-create-panel">
              <h2>Add a project</h2>
              <EntryForm kind={kind} />
            </div>
          </details>
        )}
      </header>
      <nav className="sholit-admin-tabs" aria-label="Content sections">
        {contentKinds.map((item) => <Link key={item} href={`/admin/content/${item}`} aria-current={item === kind ? "page" : undefined}>{sectionTitles[item]}</Link>)}
      </nav>
      {kind === "projects" && entries && (
        <section
          className="sholit-admin-stat-grid project-content-stats"
          aria-label="Project content summary"
        >
          {projectStats.map(([label, amount]) => (
            <article className="sholit-admin-stat" key={label}>
              <span>{label}</span>
              <strong>{amount}</strong>
            </article>
          ))}
        </section>
      )}
      {query.saved && <p className="sholit-admin-notice" data-state="success" role="status">
        Entry saved. {savedJob && <Link href={jobApplicationHref(savedJob)}>Open public application link</Link>}
      </p>}
      {query.deleted && <p className="sholit-admin-notice" data-state="success" role="status">Entry deleted.</p>}
      {query.error && <p className="sholit-admin-notice" data-state="error" role="alert">The entry was not saved. {query.reason ?? "Check your permissions and required fields."}</p>}
      {!entries && <p className="sholit-admin-notice" data-state="error" role="alert">{response?.status === 403 ? "Your role does not allow editing this section." : "Content administration is unavailable."}</p>}
      {entries && (
        <section
          className={`sholit-admin-panel content-admin-list${kind === "projects" ? " project-content-list" : ""}`}
          aria-label={`${sectionTitles[kind]} entries`}
        >
          <header className="sholit-admin-panel-heading content-admin-list-heading">
            <div>
              <h2>{kind === "projects" ? "Project portfolio" : "Content entries"}</h2>
              <p>{entries.items.length} {kind === "projects" ? "projects" : "entries"} on this page</p>
            </div>
            {kind === "projects" && (
              <Link className="sholit-admin-inline-link" href="/projects" target="_blank" rel="noopener noreferrer">
                Preview public page
              </Link>
            )}
          </header>
          {kind !== "projects" && (
            <details className="sholit-admin-entry">
              <summary>{kind === "careers" ? "Post a job" : "Add an entry"}</summary>
              <EntryForm kind={kind} />
            </details>
          )}
          {entries.items.map((entry) => (
            <details
              className={`sholit-admin-entry${kind === "projects" ? " project-content-entry" : ""}`}
              key={entry.slug}
            >
              <summary className={kind === "projects" ? "project-content-summary" : undefined}>
                {kind === "projects" ? (
                  <>
                    <span className="project-content-title">
                      <strong>{entry.title}</strong>
                      <small>{entry.slug}</small>
                    </span>
                    <span className="project-content-badges">
                      <span data-state={entry.published ? "published" : "draft"}>
                        {entry.published ? "Published" : "Draft"}
                      </span>
                      <span data-section={entry.section === "concept" ? "concept" : "case-study"}>
                        {entry.section === "concept" ? "Concept" : "Case study"}
                      </span>
                    </span>
                  </>
                ) : (
                  `${entry.title} · ${entry.published ? "Published" : "Draft"}`
                )}
              </summary>
              {kind === "careers" && entry.published && (
                <Link className="sholit-admin-inline-link" href={jobApplicationHref(entry.slug)}>Open public application link</Link>
              )}
              <EntryForm kind={kind} entry={entry} />
            </details>
          ))}
          {entries.items.length === 0 && (
            <div className="sholit-admin-empty">
              <h3>{kind === "projects" ? "No project cards yet" : "No entries in this section yet"}</h3>
              <p>{kind === "projects"
                ? "Add a project to start building your public portfolio."
                : "Add an entry to start publishing on the website."}</p>
            </div>
          )}
          {kind === "projects" && (entries.has_next_page || page > 1) && (
            <p className="project-content-page-note">
              Summary counts include only the projects on this page.
            </p>
          )}
          <nav className="sholit-admin-pagination" aria-label="Content pages">
            {page > 1 && <Link className="sholit-admin-button" href={`?page=${page - 1}`}>Previous page</Link>}
            {entries.has_next_page && page < 10000 && <Link className="sholit-admin-button" href={`?page=${page + 1}`}>Next page</Link>}
          </nav>
        </section>
      )}
    </main>
  );
}
