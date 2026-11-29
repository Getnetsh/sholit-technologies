import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { services } from "../../services";
import { ServiceDetailContent, serviceIntro } from "../service-detail-content";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return services.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!services.some((item) => item.slug === slug)) return {};
  const { title, description } = await serviceIntro(slug, "en");
  return { title: `${title} | Sholit Technologies`, description, alternates: { languages: { en: `/services/${slug}`, am: `/am/services/${slug}` } } };
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  if (!services.some((item) => item.slug === slug)) notFound();
  return <ServiceDetailContent slug={slug} locale="en" />;
}
