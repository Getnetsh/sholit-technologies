import { productShareImage } from "../../og/og-card";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiRequest } from "../../content-api";
import { productBranding, productDescriptions } from "../product-branding";
import { ShareProductButton } from "../share-product-button";

type Product = {
  slug: string;
  name: string;
  sholit_domain: string;
  destination_url: string | null;
  category: string | null;
  tagline: string | null;
  description: string | null;
  audience: string | null;
  benefits: string[];
  logo_url: string | null;
  logo_alt: string | null;
  image_url: string | null;
  image_alt: string | null;
  availability: string | null;
  verified: boolean;
  external_enabled: boolean;
  landing_page_available: boolean;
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
  const description = product.verified ? product.description ?? product.tagline ?? productDescriptions[product.slug] : productDescriptions[product.slug] ?? "Explore a Sholit ecosystem product.";
  const image = product.slug === "yeneguday" ? undefined : product.image_url ?? productShareImage(product.slug);
  return {
    title: `${product.name} | Sholit Technologies`,
    description,
    openGraph: { title: product.name, description, ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: product.image_alt ?? product.logo_alt ?? `${product.name} preview` }] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title: product.name, description, ...(image ? { images: [image] } : {}) },
  };
}

export default async function ProductDetail({ params }: Props) {
  const { slug } = await params;
  const product = await loadProduct(slug);
  if (!product) notFound();
  const hasLandingPage = product.landing_page_available && Boolean(product.destination_url);
  const launchable = product.external_enabled && hasLandingPage;
  const cta = productBranding[product.slug]?.cta ?? `Open ${product.name}`;
  const shareDescription = product.verified ? product.description ?? product.tagline ?? productDescriptions[product.slug] ?? "Explore a Sholit ecosystem product." : productDescriptions[product.slug] ?? "Explore a Sholit ecosystem product.";
  const sharePath = hasLandingPage ? `/products/${product.slug}` : `/products/${product.slug}/coming-soon`;
  return <main id="main" className="shell section subpage public-page">
    <p><Link href="/products">← All products</Link></p>
    <div className="product-detail-title"><span className="product-detail-icon-frame" aria-hidden="true">
      {productBranding[product.slug]?.icon ? <img src={productBranding[product.slug].icon} alt="" /> : <span>{product.name.slice(0, 1)}</span>}
    </span><div><p className="eyebrow">{product.verified ? (product.availability?.replaceAll("_", " ") ?? "Availability not set") : "Details pending verification"}</p>
      <h1>{product.name}</h1></div></div>
    {product.verified ? <>
      {product.category && <p className="customer-category">{product.category}</p>}
      {product.tagline && <p>{product.tagline}</p>}
      {product.description && <p>{product.description}</p>}
      {product.audience && <p><strong>For:</strong> {product.audience}</p>}
      {!!product.benefits.length && <section className="page-details"><h2>Benefits</h2><ul>{product.benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}</ul></section>}
      {product.logo_url && <img src={product.logo_url} alt={product.logo_alt || `${product.name} logo`} width={160} height={100} />}
      {product.image_url && <img src={product.image_url} alt={product.image_alt ?? ""} className="page-details" />}
      <div className="product-detail-actions">
        {launchable && <a className="button" href={`/products/${product.slug}/launch`} target="_blank" rel="noopener noreferrer">{cta}<span aria-hidden="true"> ↗</span><span className="visually-hidden"> (opens in a new tab)</span></a>}
        {!hasLandingPage && <Link className="button" href={`/products/${product.slug}/coming-soon`}>See what’s coming <span aria-hidden="true">→</span></Link>}
        {hasLandingPage && !launchable && <p role="status">This product’s external link is disabled by Sholit.</p>}
        {product.slug !== "yeneguday" && <ShareProductButton name={product.name} description={shareDescription} path={sharePath} />}
      </div>
    </> : <section className="public-panel page-details">
      <p>The registry contains the product name and proposed Sholit address. A product owner still needs to confirm its description, availability, audience, benefits, and destination.</p>
      <p>Proposed address: <code>{product.sholit_domain}</code></p>
      <div className="product-detail-actions">
        {launchable && <a className="button" href={`/products/${product.slug}/launch`} target="_blank" rel="noopener noreferrer">{cta}<span aria-hidden="true"> ↗</span><span className="visually-hidden"> (opens in a new tab)</span></a>}
        {!hasLandingPage && <Link className="button" href={`/products/${product.slug}/coming-soon`}>See what’s coming <span aria-hidden="true">→</span></Link>}
        {hasLandingPage && !launchable && <p>No external product link is available.</p>}
        {product.slug !== "yeneguday" && <ShareProductButton name={product.name} description={shareDescription} path={sharePath} />}
      </div>
    </section>}
  </main>;
}
