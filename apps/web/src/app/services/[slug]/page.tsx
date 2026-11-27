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
          <p>Share your goals and requirements with the Sholit team.</p>
          <Link className="button" href="/request-a-project">Start your project</Link>
        </aside>
      </div>
    </main>
  );
}
