import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { services } from "../../services";
import { PageIntro } from "../../page-intro";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return services.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const service = services.find((item) => item.slug === slug);
  return service ? { title: service.name + " | Sholit Technologies", description: service.description } : {};
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const service = services.find((item) => item.slug === slug);
  if (!service) notFound();

  return (
    <main id="main" className="shell section subpage public-page">
      <PageIntro title={service.name} description={service.description} backHref="/services" backLabel="Services" />
      <div className="service-detail-layout">
        <section className="public-panel" aria-labelledby="offerings-title">
          <h2 id="offerings-title">What we offer</h2>
          <ul className="public-list">
            {service.offerings.map((offering) => <li key={offering}>{offering}</li>)}
          </ul>
        </section>
        <aside className="public-panel public-panel-accent">
          <h2>Discuss a project</h2>
          <p>Tell us what you want to improve, what’s in place today, and any deadlines or constraints.</p>
          <Link className="button" href={{ pathname: "/request-a-project", query: { service: service.slug } }}>Start your project</Link>
          <p><Link href="/services#process">See how we deliver projects</Link></p>
        </aside>
      </div>
    </main>
  );
}
