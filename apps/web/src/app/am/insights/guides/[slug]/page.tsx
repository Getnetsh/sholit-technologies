import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { guideText, guides } from "../../../../insights/guides";
import { GuideDetailContent } from "../../../../insights/guide-detail-content";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() { return guides.map(({ slug }) => ({ slug })); }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const guide = guides.find((item) => item.slug === slug);
  const text = guide && guideText(guide, "am");
  return guide && text ? { title: `${text.title} | ሾሊት ጽሑፎች`, description: text.summary, alternates: { languages: { am: `/am/insights/guides/${slug}`, en: `/insights/guides/${slug}` } } } : {};
}

export default async function AmharicGuidePage({ params }: Props) {
  const { slug } = await params;
  const guide = guides.find((item) => item.slug === slug);
  if (!guide) notFound();
  return <GuideDetailContent guide={guide} locale="am" />;
}
