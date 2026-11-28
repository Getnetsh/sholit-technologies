import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiRequest, contentKinds, isContentKind, parsePage } from "../../content-api";
import type { ContentEntry, ContentPage } from "../../content-api";
import { amharicSections, amharicServices } from "../am-content";
import { InquiryForm } from "../../[section]/inquiry-form";
import { services as serviceList } from "../../services";

type Props = { params: Promise<{ section: string }>; searchParams: Promise<{ page?: string; q?: string; service?: string }> };
type StaticSection = keyof typeof amharicSections;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section } = await params;
  if (!Object.hasOwn(amharicSections, section) && section !== "services") return {};
  const content = section === "services" ? { title: "አገልግሎቶቻችን", description: "የሾሊት ቴክኖሎጂስ የሶፍትዌር፣ የሰው ሰራሽ አስተውሎት እና የደመና አገልግሎቶች።" } : amharicSections[section as StaticSection];
  return { title: `${content.title} | ሾሊት ቴክኖሎጂስ`, description: content.description, alternates: { languages: { am: `/am/${section}`, en: `/${section}` } } };
}

function EntryCard({ entry, section }: { entry: ContentEntry; section: string }) {
  const translated = Boolean(entry.title_am && entry.summary_am && entry.body_am);
  return <article className="service public-panel" lang={translated ? "am" : "en"}>
    {!translated && <p><small>ይህ ይዘት በእንግሊዝኛ ነው።</small></p>}
    <h2><Link href={`/am/${section}/${entry.slug}`}>{translated ? entry.title_am : entry.title}</Link></h2>
    <p>{translated ? entry.summary_am : entry.summary}</p>
  </article>;
}

export default async function AmharicSection({ params, searchParams }: Props) {
  const { section } = await params;
  if (section !== "services" && !Object.hasOwn(amharicSections, section)) notFound();
  const copy = section === "services" ? { title: "አገልግሎቶቻችን", description: "ለድርጅቶች ተግባራዊ የሆኑ የቴክኖሎጂ መፍትሔዎች።", paragraphs: [] } : amharicSections[section as StaticSection];
  const paramsQuery = await searchParams;
  const page = parsePage(paramsQuery.page);
  const search = paramsQuery.q?.trim().slice(0, 100) ?? "";
  let entries: ContentPage | undefined;
  if (isContentKind(section)) {
    const response = await apiRequest(`/api/v1/content/${section}?${new URLSearchParams({ page: String(page), q: search })}`);
    if (response?.ok) entries = await response.json() as ContentPage;
  }
  const service = section === "services" ? amharicServices : undefined;

  return <main id="main" className="shell section subpage public-page" lang="am">
    <p><Link href="/am">← ወደ ዋናው ገጽ</Link></p>
    <h1>{copy.title}</h1><p>{copy.description}</p>
    {copy.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
    {service && <div className="page-details service-grid">{service.map(([slug, title, description]) => <article className="service public-panel" key={slug}>
      <h2><Link href={`/am/services/${slug}`}>{title}</Link></h2><p>{description}</p>
    </article>)}</div>}
    {isContentKind(section) && <div className="page-details">
      <form className="inquiry-form directory-search" method="get" lang="am">
        <label>ፈልግ<input name="q" type="search" maxLength={100} defaultValue={search} /></label>
        <button className="button button-secondary" type="submit">ፈልግ</button>
      </form>
      {!entries && <p>ይዘቱ ለጊዜው አይገኝም።</p>}
      {entries?.items.map((entry) => <EntryCard entry={entry} section={section} key={entry.slug} />)}
      {entries?.items.length === 0 && <p>የታተሙ ጽሑፎች አልተገኙም።</p>}
      <nav className="form-actions" aria-label="የገጽ አሰሳ">
        {page > 1 && <Link href={`?page=${page - 1}&q=${encodeURIComponent(search)}`}>ቀዳሚ</Link>}
        {entries?.has_next_page && <Link href={`?page=${page + 1}&q=${encodeURIComponent(search)}`}>ቀጣይ</Link>}
      </nav>
    </div>}
    {section === "assistant" && <p><Link className="button" href="/assistant?lang=am">በአማርኛ ጥያቄ ይጠይቁ</Link></p>}
    {section === "contact" && <div className="public-panel public-form-panel page-details"><InquiryForm kind="contact" locale="am" /></div>}
    {section === "request-a-project" && <div className="public-panel public-form-panel page-details"><InquiryForm kind="project" locale="am" initialProjectType={amharicServices.find(([slug]) => slug === paramsQuery.service)?.[1] ?? serviceList.find(({ slug }) => slug === paramsQuery.service)?.name} key={paramsQuery.service ?? "general"} /></div>}
    {!contentKinds.includes(section as typeof contentKinds[number]) && !["services", "contact", "request-a-project"].includes(section) && <p className="page-details"><Link href="/am/contact">ጥያቄ አለዎት? ያግኙን</Link></p>}
  </main>;
}
