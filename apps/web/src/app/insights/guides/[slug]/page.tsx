import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { guides } from "../../guides";
import { GuideDetailContent } from "../../guide-detail-content";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() { return guides.map(({ slug }) => ({ slug })); }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const guide = guides.find((item) => item.slug === slug);
  return guide ? { title: guide.title + " | Sholit Insights", description: guide.summary } : {};
}

export default async function GuidePage({ params }: Props) {
  const { slug } = await params;
  const guide = guides.find((item) => item.slug === slug);
  if (!guide) notFound();
  return <GuideDetailContent guide={guide} locale="en" />;
}
