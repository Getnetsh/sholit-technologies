import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiRequest, parsePage } from "../../content-api";
import type { ContentEntry, ContentPage } from "../../content-api";
import { isSectionKey, sectionIntro, SectionPageContent, type SectionQuery } from "../../[section]/section-page-content";
import { siteCopy } from "../../site-copy-server";

type Props = { params: Promise<{ section: string }>; searchParams: Promise<SectionQuery> };
const listingSections = ["projects", "insights", "assistant"] as const;
type ListingSection = typeof listingSections[number];
const isListingSection = (value: string): value is ListingSection => (listingSections as readonly string[]).includes(value);

/** Title and introduction for the simpler Amharic listing pages, from the editable site text. */
async function listingIntro(section: ListingSection) {
  const c = await siteCopy("am");
  if (section === "projects") return { title: [c("projects.title"), c("projects.highlight")].filter(Boolean).join(" "), description: c("projects.lead") ?? undefined };
  if (section === "insights") return { title: c("insights.title") ?? "", description: c("insights.lead") ?? undefined };
  return { title: c("page.assistant.title") ?? "", description: c("page.assistant.description") ?? undefined };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section } = await params;
  const intro = isSectionKey(section) ? await sectionIntro(section, "am") : isListingSection(section) ? await listingIntro(section) : undefined;
  if (!intro) return {};
  return { title: `${intro.title} | ሾሊት ቴክኖሎጂስ`, description: intro.description, alternates: { languages: { am: `/am/${section}`, en: `/${section}` } } };
}

function EntryCard({ entry, section }: { entry: ContentEntry; section: string }) {
  const translated = Boolean(entry.title_am && entry.summary_am && entry.body_am);
  return <article className="service public-panel" lang={translated ? "am" : "en"}>
    {!translated && <p lang="am"><small>ይህ ይዘት በእንግሊዝኛ ነው።</small></p>}
    <h2><Link href={`/am/${section}/${entry.slug}`}>{translated ? entry.title_am : entry.title}</Link></h2>
    <p>{translated ? entry.summary_am : entry.summary}</p>
  </article>;
}

export default async function AmharicSection({ params, searchParams }: Props) {
  const { section } = await params;
  const query = await searchParams;
  if (isSectionKey(section)) return <SectionPageContent section={section} locale="am" query={query} />;
  if (!isListingSection(section)) notFound();
  const intro = await listingIntro(section);
  const page = parsePage(query.page);
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  let entries: ContentPage | undefined;
  if (section !== "assistant") {
    const response = await apiRequest(`/api/v1/content/${section}?${new URLSearchParams({ page: String(page), q: search })}`);
    if (response?.ok) entries = await response.json() as ContentPage;
  }

  return <main id="main" className="shell section subpage public-page" lang="am">
    <p><Link href="/am">← ወደ ዋናው ገጽ</Link></p>
    <h1>{intro.title}</h1>{intro.description && <p>{intro.description}</p>}
    {section !== "assistant" && <div className="page-details">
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
    <p className="page-details"><Link href="/am/contact">ጥያቄ አለዎት? ያግኙን</Link></p>
  </main>;
}
