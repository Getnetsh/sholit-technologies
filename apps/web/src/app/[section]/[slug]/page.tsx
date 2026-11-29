import Link from "next/link";
import { notFound } from "next/navigation";
import { apiRequest, isContentKind } from "../../content-api";
import type { ContentEntry } from "../../content-api";
import "../../projects/project-detail.css";
import { projectImage } from "../../projects/project-image";
import { ApplicationForm } from "./application-form";
import { PageIntro } from "../../page-intro";

export default async function ContentDetail({
  params,
}: { params: Promise<{ section: string; slug: string }> }) {
  const { section, slug } = await params;
  if (!isContentKind(section) || slug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) notFound();
  const response = await apiRequest(`/api/v1/content/${section}/${slug}`);
  if (response?.status === 404) notFound();
  if (!response?.ok) {
    return <main id="main" className="shell section subpage"><h1>Content temporarily unavailable</h1><Link href={`/${section}`}>Return to listings</Link></main>;
  }
  const entry = await response.json() as ContentEntry;
  const image = projectImage(entry);
  return (
    <main id="main" className="shell section subpage public-page">
      <PageIntro title={entry.title} description={entry.summary} backHref={`/${section}`} backLabel={section[0].toUpperCase() + section.slice(1)} />
      {section === "projects" && entry.section === "concept" && <p className="eyebrow">Concept portfolio - illustrative, not client work</p>}
      {section === "projects" && entry.section === "concept" && image && <figure className="project-detail-visual">
        <img src={image} alt={`${entry.title} concept illustration`} />
        <figcaption>Illustrative concept visual - not a production interface.</figcaption>
      </figure>}
      <article className="page-details public-panel published-body">{entry.body}</article>
      {section === "projects" && (
        <div className="form-actions">
          <Link className="button" href="/request-a-project">Discuss a similar project</Link>
          <Link href="/projects#project-list">Back to all projects</Link>
        </div>
      )}
      {section === "careers" && <div className="public-panel public-form-panel"><ApplicationForm slug={entry.slug} /></div>}
    </main>
  );
}
