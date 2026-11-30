import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { apiRequest, isContentKind } from "../../../content-api";
import type { ContentEntry } from "../../../content-api";
import { ContentDetailContent } from "../../../[section]/content-detail-content";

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
  return <ContentDetailContent entry={entry} section={section} locale="am" />;
}
