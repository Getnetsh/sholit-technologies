import type { Metadata } from "next";
import Link from "next/link";
import { ApplicationForm } from "../../../[section]/[slug]/application-form";
import { notFound } from "next/navigation";
import { apiRequest, isContentKind } from "../../../content-api";
import type { ContentEntry } from "../../../content-api";
import { amharicServices } from "../../am-content";

type Props = { params: Promise<{ section: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section, slug } = await params;
  if (section === "services") {
    const service = amharicServices.find(([id]) => id === slug);
    return service ? { title: `${service[1]} | ሾሊት ቴክኖሎጂስ`, description: service[2] } : {};
  }
  if (!isContentKind(section)) return {};
  const response = await apiRequest(`/api/v1/content/${section}/${slug}`);
  if (!response?.ok) return {};
  const entry = await response.json() as ContentEntry;
  const translated = Boolean(entry.title_am && entry.summary_am && entry.body_am);
  return { title: `${translated ? entry.title_am : entry.title} | ሾሊት ቴክኖሎጂስ`, description: translated ? entry.summary_am! : entry.summary };
}

export default async function AmharicDetail({ params }: Props) {
  const { section, slug } = await params;
  if (section === "services") {
    const service = amharicServices.find(([id]) => id === slug);
    if (!service) notFound();
    return <main id="main" className="shell section subpage public-page" lang="am">
      <Link href="/am/services">← ወደ አገልግሎቶች</Link><h1>{service[1]}</h1><p>{service[2]}</p>
      <section className="public-panel page-details"><h2>የምናቀርበው</h2><p>{service[3]}</p>
        <Link className="button" href={`/am/request-a-project?service=${service[0]}`}>ስለ ፕሮጀክት ይወያዩ</Link>
      </section>
    </main>;
  }
  if (!isContentKind(section)) notFound();
  const response = await apiRequest(`/api/v1/content/${section}/${slug}`);
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main id="main" className="shell section subpage" lang="am"><h1>ይዘቱ ለጊዜው አይገኝም።</h1><Link href={`/am/${section}`}>ወደ ዝርዝሩ ይመለሱ</Link></main>;
  const entry = await response.json() as ContentEntry;
  const translated = Boolean(entry.title_am && entry.summary_am && entry.body_am);
  return <main id="main" className="shell section subpage public-page" lang={translated ? "am" : "en"}>
    <Link href={`/am/${section}`} lang="am">← ወደ ዝርዝሩ</Link>
    {!translated && <p lang="am">ይህ ይዘት በእንግሊዝኛ ነው።</p>}
    <h1>{translated ? entry.title_am : entry.title}</h1><p>{translated ? entry.summary_am : entry.summary}</p>
    <article className="page-details public-panel published-body">{translated ? entry.body_am : entry.body}</article>
    {section === "careers" && <div className="public-panel public-form-panel page-details" lang="am"><ApplicationForm slug={entry.slug} locale="am" /></div>}
  </main>;
}
