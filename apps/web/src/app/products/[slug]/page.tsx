import { productShareImage } from "../../og/og-card";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiRequest } from "../../content-api";
import { cardBackground, productLinks, productText, type Product } from "../product-display";
import { ShareProductButton } from "../share-product-button";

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
  const { description } = productText(product, "en");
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
  const { hasLandingPage, launchable } = productLinks(product);
  const { description, category, tagline, benefits, cta } = productText(product, "en");
  const sharePath = hasLandingPage ? `/products/${product.slug}` : `/products/${product.slug}/coming-soon`;
  return <main id="main" className="shell section subpage public-page">
    <p><Link href="/products">← All products</Link></p>
    <div className="product-detail-title"><span className="product-detail-icon-frame" style={cardBackground(product)} aria-hidden="true">
      {product.logo_url ? <img src={product.logo_url} alt="" /> : <span>{product.name.slice(0, 1)}</span>}
    </span><div><p className="eyebrow">{product.availability?.replaceAll("_", " ") ?? (hasLandingPage ? "Product website" : "Coming soon")}</p>
      <h1>{product.name}</h1></div></div>
    {category && <p className="customer-category">{category}</p>}
    {tagline && <p>{tagline}</p>}
    <p>{description}</p>
    {product.audience && <p><strong>For:</strong> {product.audience}</p>}
    {!!benefits.length && <section className="page-details"><h2>Benefits</h2><ul>{benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}</ul></section>}
    {product.image_url && <img src={product.image_url} alt={product.image_alt ?? ""} className="page-details" />}
    <div className="product-detail-actions">
      {launchable && <a className="button" href={`/products/${product.slug}/launch`} target="_blank" rel="noopener noreferrer">{cta}<span aria-hidden="true"> ↗</span><span className="visually-hidden"> (opens in a new tab)</span></a>}
      {!hasLandingPage && <Link className="button" href={`/products/${product.slug}/coming-soon`}>See what’s coming <span aria-hidden="true">→</span></Link>}
      {hasLandingPage && !launchable && <p role="status">No external product link is available.</p>}
      {product.slug !== "yeneguday" && <ShareProductButton name={product.name} description={description} path={sharePath} />}
    </div>
  </main>;
}
