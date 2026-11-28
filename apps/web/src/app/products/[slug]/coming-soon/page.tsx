import { productShareImage } from "../../../og/og-card";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiRequest } from "../../../content-api";
import { productBranding, productDescriptions } from "../../product-branding";
import { ShareProductButton } from "../../share-product-button";
import { ProductInterestForm } from "./product-interest-form";

type Product = {
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  destination_url: string | null;
  landing_page_available: boolean;
  verified: boolean;
};

type Props = { params: Promise<{ slug: string }> };

async function loadProduct(slug: string): Promise<Product | undefined> {
  const response = await apiRequest(`/api/v1/products/${slug}`);
  if (!response?.ok) return;
  return await response.json() as Product;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadProduct(slug);
  if (!product) return {};
  const image = slug === "yeneguday" ? undefined : productShareImage(slug);
  return {
    title: `${product.name} is coming soon | Sholit Technologies`,
    description: `A dedicated ${product.name} landing page is being prepared. Request an update from Sholit and return when it is ready.`,
    robots: { index: false, follow: true },
    openGraph: { title: `${product.name} is coming soon`, description: `A dedicated ${product.name} landing page is being prepared.`, ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: `${product.name} preview` }] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title: `${product.name} is coming soon`, description: `A dedicated ${product.name} landing page is being prepared.`, ...(image ? { images: [image] } : {}) },
  };
}

export default async function ProductComingSoon({ params }: Props) {
  const { slug } = await params;
  const product = await loadProduct(slug);
  if (!product) notFound();
  if (product.landing_page_available && product.destination_url) notFound();

  const description = product.verified
    ? product.description ?? product.tagline ?? productDescriptions[product.slug]
    : productDescriptions[product.slug] ?? "A new product in the Sholit ecosystem.";
  const icon = productBranding[product.slug]?.icon;

  return <main id="main" className="product-coming-soon shell section public-page">
    <Link className="coming-soon-back" href="/products"><span aria-hidden="true">←</span> Back to Sholit products</Link>
    <div className="coming-soon-layout">
      <section className="coming-soon-story" aria-labelledby="coming-soon-title">
        <p className="coming-soon-kicker"><span aria-hidden="true" /> A new Sholit experience is on the way</p>
        <div className="coming-soon-product-mark" aria-hidden="true">
          {icon ? <img src={icon} alt="" /> : <span>{product.name.slice(0, 1)}</span>}
        </div>
        <p className="eyebrow">Sholit product</p>
        <h1 id="coming-soon-title">{product.name}<span> is coming soon.</span></h1>
        <p className="coming-soon-description">{description}</p>
        <div className="coming-soon-expectation">
          <span className="coming-soon-spark" aria-hidden="true">✦</span>
          <div><h2>A page made for this product</h2><p>We’re preparing a dedicated place to learn what it does, see when it’s ready, and take the next step.</p></div>
        </div>
        <p className="coming-soon-timing">We don’t have a launch date to share yet. Leave a note and we’ll let you know when the page is ready.</p>
      </section>

      <aside className="coming-soon-panel" aria-labelledby="product-interest-title">
        <div className="coming-soon-panel-heading"><span className="coming-soon-mail" aria-hidden="true">✉</span><div>
          <p className="eyebrow">Stay in the loop</p><h2 id="product-interest-title">Want to hear about {product.name}?</h2>
        </div></div>
        <p>Send us a quick note. The Sholit team can follow up when there’s something new to share.</p>
        <ProductInterestForm productName={product.name} />
        <small className="coming-soon-privacy">Your details are used to respond to this product request.</small>
      </aside>
    </div>
    <footer className="coming-soon-footer"><span>Part of the Sholit Technologies ecosystem</span>
      <span className="coming-soon-footer-actions">{product.slug !== "yeneguday" && <ShareProductButton name={product.name} description={description} path={`/products/${product.slug}/coming-soon`} />}<Link href="/">Return to sholit.com <span aria-hidden="true">↗</span></Link></span>
    </footer>
  </main>;
}
