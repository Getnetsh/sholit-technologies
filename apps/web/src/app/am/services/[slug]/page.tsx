import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { services } from "../../../services";
import { ServiceDetailContent, serviceIntro } from "../../../services/service-detail-content";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return services.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!services.some((item) => item.slug === slug)) return {};
  const { title, description } = await serviceIntro(slug, "am");
  return { title: `${title} | ሾሊት ቴክኖሎጂስ`, description, alternates: { languages: { am: `/am/services/${slug}`, en: `/services/${slug}` } } };
}

export default async function AmharicServicePage({ params }: Props) {
  const { slug } = await params;
  if (!services.some((item) => item.slug === slug)) notFound();
  return <ServiceDetailContent slug={slug} locale="am" />;
}
