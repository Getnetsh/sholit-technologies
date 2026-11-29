import Link from "next/link";
import { localizedHref } from "../navigation-links";
import { PageIntro } from "../page-intro";
import { copyLines, type Locale } from "../site-copy";
import { siteCopy } from "../site-copy-server";

/** Name and description of one service, used for the page and its metadata. */
export async function serviceIntro(slug: string, locale: Locale) {
  const c = await siteCopy(locale);
  return { title: c(`service.${slug}.name`) ?? "", description: c(`service.${slug}.description`) ?? undefined };
}

export async function ServiceDetailContent({ slug, locale }: { slug: string; locale: Locale }) {
  const c = await siteCopy(locale);
  const am = locale === "am";
  const href = (path: string) => localizedHref(path, am);
  const { title, description } = await serviceIntro(slug, locale);
  const offerings = copyLines(c(`service.${slug}.offerings`));

  return (
    <main id="main" className="shell section subpage public-page" lang={locale}>
      <PageIntro title={title} description={description} backHref={href("/services")} backLabel={am ? "አገልግሎቶች" : "Services"} />
      <div className="service-detail-layout">
        {offerings.length > 0 && <section className="public-panel" aria-labelledby="offerings-title">
          <h2 id="offerings-title">{c("servicedetail.offer")}</h2>
          <ul className="public-list">{offerings.map((offering) => <li key={offering}>{offering}</li>)}</ul>
        </section>}
        <aside className="public-panel public-panel-accent">
          {c("servicedetail.cta.title") && <h2>{c("servicedetail.cta.title")}</h2>}
          {c("servicedetail.cta.text") && <p>{c("servicedetail.cta.text")}</p>}
          {c("servicedetail.cta.button") && <Link className="button" href={`${href("/request-a-project")}?service=${slug}`}>{c("servicedetail.cta.button")}</Link>}
          {c("servicedetail.process") && <p><Link href={`${href("/services")}#process`}>{c("servicedetail.process")}</Link></p>}
        </aside>
      </div>
    </main>
  );
}
