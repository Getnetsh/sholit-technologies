import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageIntro } from "../../../page-intro";
import { guides, topicFor } from "../../guides";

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
  const [topic, label] = topicFor(guide);
  return (
    <main id="main" className="shell section subpage public-page">
      <PageIntro title={guide.title} description={guide.summary} backHref="/insights" backLabel="Blog & Insights" />
      <article className="public-panel published-body page-details">
        {guide.sections.map(([heading, text]) => <section key={heading} className="page-details"><h2>{heading}</h2><p>{text}</p></section>)}
        <Link className="button" href={`/insights?topic=${topic}#article-list`}>More about {label}</Link>
      </article>
    </main>
  );
}
