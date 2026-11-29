import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isSectionKey, sectionIntro, sectionKeys, SectionPageContent, type SectionQuery } from "./section-page-content";

type Props = { params: Promise<{ section: string }>; searchParams: Promise<SectionQuery> };

export function generateStaticParams() {
  return sectionKeys.map((section) => ({ section }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section } = await params;
  if (!isSectionKey(section)) return {};
  return { ...await sectionIntro(section, "en"), alternates: { languages: { en: `/${section}`, am: `/am/${section}` } } };
}

export default async function SectionPage({ params, searchParams }: Props) {
  const { section } = await params;
  if (!isSectionKey(section)) notFound();
  return <SectionPageContent section={section} locale="en" query={await searchParams} />;
}
