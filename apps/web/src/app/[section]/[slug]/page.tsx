import Link from "next/link";
import { notFound } from "next/navigation";
import { apiRequest, isContentKind } from "../../content-api";
import type { ContentEntry } from "../../content-api";
import { ContentDetailContent } from "../content-detail-content";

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
  return <ContentDetailContent entry={entry} section={section} locale="en" />;
}
