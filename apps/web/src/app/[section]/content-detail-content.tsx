import Link from "next/link";
import type { ContentEntry } from "../content-api";
import { ApplicationForm } from "./[slug]/application-form";
import { PageIntro } from "../page-intro";
import { projectImage } from "../projects/project-image";
import type { Locale } from "../site-copy";
import { formStrings } from "../form-strings";
import { JobDescription } from "../job-description";
import { JobFacts } from "../job-posting";
import "../careers.css";
import { jobApplicationId } from "../job-application-link";
import { localizedHref } from "../navigation-links";
import "../projects/project-detail.css";

export function ContentDetailContent({ entry, section, locale }: { entry: ContentEntry; section: string; locale: Locale }) {
  const am = locale === "am";
  const translated = am && Boolean(entry.title_am && entry.summary_am && entry.body_am);
  const title = translated ? entry.title_am! : entry.title;
  const summary = translated ? entry.summary_am! : entry.summary;
  const body = translated ? entry.body_am! : entry.body;
  const backHref = localizedHref(`/${section}`, am);
  const backLabel = am ? (section === "projects" ? "ፕሮጀክቶች" : "ዝርዝር") : section[0].toUpperCase() + section.slice(1);

  if (section === "careers") {
    const contentLang = translated ? "am" : "en";
    return (
      <main id="main" className="shell section subpage public-page job-page" lang={locale}>
        <header className="job-page-hero">
          <Link className="job-back-link" href={backHref}>
            <span aria-hidden="true">←</span> {am ? "ወደ የሥራ ዕድሎች ተመለስ" : "Back to open roles"}
          </Link>
          <div className="job-hero-overview">
            <div className="job-hero-copy" lang={contentLang}>
              <h1>{title}</h1>
              <p>{summary}</p>
            </div>
            <a className="careers-hero-cta" href={`#${jobApplicationId}`}>
              {formStrings(locale).applyTitle} <span aria-hidden="true">↓</span>
            </a>
          </div>
          <JobFacts entry={entry} locale={locale} />
        </header>
        <div className="job-application-layout">
          <article className="job-role-panel" aria-labelledby="job-role-heading">
            <h2 id="job-role-heading">{am ? "ስለ ሥራ መደቡ" : "About the role"}</h2>
            {am && !translated && <p>ይህ ይዘት በእንግሊዝኛ ነው።</p>}
            <JobDescription body={body} lang={contentLang} />
          </article>
          <section id={jobApplicationId} className="job-application-card" aria-labelledby="job-application-title" tabIndex={-1}>
            <header className="job-application-heading">
              <h2 id="job-application-title">{formStrings(locale).applyTitle}</h2>
              <p lang={contentLang}>{title}</p>
            </header>
            <ApplicationForm slug={entry.slug} locale={locale} />
          </section>
        </div>
      </main>
    );
  }

  const image = projectImage(entry);

  return (
    <main id="main" className="shell section subpage public-page" lang={am && translated ? "am" : locale}>
      {am
        ? <><p><Link href={backHref}>← {backLabel}</Link></p>{!translated && <p lang="am">ይህ ይዘት በእንግሊዝኛ ነው።</p>}</>
        : <PageIntro title={title} description={summary} backHref={backHref} backLabel={backLabel} />}
      {am && <><h1>{title}</h1><p>{summary}</p></>}
      {section === "projects" && entry.section === "concept" && <p className="eyebrow">{am ? "የጽንሰ-ሐሳብ ፖርትፎሊዮ - የደንበኛ ሥራ አይደለም" : "Concept portfolio - illustrative, not client work"}</p>}
      {section === "projects" && entry.section === "concept" && image && <figure className="project-detail-visual">
        <img src={image} alt={`${title} concept illustration`} />
        <figcaption>{am ? "የጽንሰ-ሐሳቡ ምስል - የምርት ማሳያ አይደለም።" : "Illustrative concept visual - not a production interface."}</figcaption>
      </figure>}
      <article className="page-details public-panel published-body">{body}</article>
      {section === "projects" && !am && (
        <div className="form-actions">
          <Link className="button" href="/request-a-project">Discuss a similar project</Link>
          <Link href="/projects#project-list">Back to all projects</Link>
        </div>
      )}
    </main>
  );
}
