import type { Metadata } from "next";
import Link from "next/link";
import { ApplicationForm } from "../../../[section]/[slug]/application-form";
import { notFound } from "next/navigation";
import { apiRequest, isContentKind } from "../../../content-api";
import type { ContentEntry } from "../../../content-api";
import "../../../projects/project-detail.css";
import { projectImage } from "../../../projects/project-image";

type Props = { params: Promise<{ section: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section, slug } = await params;
  if (!isContentKind(section)) return {};
  const response = await apiRequest(`/api/v1/content/${section}/${slug}`);
  if (!response?.ok) return {};
  const entry = await response.json() as ContentEntry;
  const translated = Boolean(entry.title_am && entry.summary_am && entry.body_am);
  return { title: `${translated ? entry.title_am : entry.title} | ሾሊት ቴክኖሎጂስ`, description: translated ? entry.summary_am! : entry.summary };
}

export default async function AmharicDetail({ params }: Props) {
  const { section, slug } = await params;
  if (!isContentKind(section)) notFound();
  const response = await apiRequest(`/api/v1/content/${section}/${slug}`);
  if (response?.status === 404) notFound();
  if (!response?.ok) return <main id="main" className="shell section subpage" lang="am"><h1>ይዘቱ ለጊዜው አይገኝም።</h1><Link href={`/am/${section}`}>ወደ ዝርዝሩ ይመለሱ</Link></main>;
  const entry = await response.json() as ContentEntry;
  const translated = Boolean(entry.title_am && entry.summary_am && entry.body_am);
  const image = projectImage(entry);
  return <main id="main" className="shell section subpage public-page" lang={translated ? "am" : "en"}>
    <Link href={`/am/${section}`} lang="am">← ወደ ዝርዝሩ</Link>
    {!translated && <p lang="am">ይህ ይዘት በእንግሊዝኛ ነው።</p>}
    <h1>{translated ? entry.title_am : entry.title}</h1><p>{translated ? entry.summary_am : entry.summary}</p>
    {section === "projects" && entry.section === "concept" && <p className="eyebrow" lang="am">የጽንሰ-ሐሳብ ፖርትፎሊዮ - የደንበኛ ሥራ አይደለም</p>}
    {section === "projects" && entry.section === "concept" && image && <figure className="project-detail-visual">
      <img src={image} alt={`${translated ? entry.title_am : entry.title} concept illustration`} />
      <figcaption lang="am">የጽንሰ-ሐሳቡ ምስል - የምርት ማሳያ አይደለም።</figcaption>
    </figure>}
    <article className="page-details public-panel published-body">{translated ? entry.body_am : entry.body}</article>
    {section === "careers" && <div className="public-panel public-form-panel page-details" lang="am"><ApplicationForm slug={entry.slug} locale="am" /></div>}
  </main>;
}
