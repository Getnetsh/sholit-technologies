import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiRequest } from "../../content-api";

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
  return {
    title: `${product.name} | Sholit Technologies`,
    description: product.verified ? product.description ?? product.tagline ?? "Explore a Sholit product." : "Product details are pending verification.",
  };
}

export default async function ProductDetail({ params }: Props) {
  const { slug } = await params;
  const product = await loadProduct(slug);
  if (!product) notFound();
  const launchable = product.verified && Boolean(product.destination_url) && ["active", "beta"].includes(product.availability ?? "");
  return <main id="main" className="shell section subpage public-page">
    <p><Link href="/products">← All products</Link></p>
    <p className="eyebrow">{product.verified ? (product.availability?.replaceAll("_", " ") ?? "Availability not set") : "Details pending verification"}</p>
    <h1>{product.name}</h1>
    {product.verified ? <>
      {product.category && <p className="customer-category">{product.category}</p>}
      {product.tagline && <p>{product.tagline}</p>}
      {product.description && <p>{product.description}</p>}
      {product.audience && <p><strong>For:</strong> {product.audience}</p>}
      {!!product.benefits.length && <section className="page-details"><h2>Benefits</h2><ul>{product.benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}</ul></section>}
      {product.logo_url && <img src={product.logo_url} alt={product.logo_alt || `${product.name} logo`} width={160} height={100} />}
      {product.image_url && <img src={product.image_url} alt={product.image_alt ?? ""} className="page-details" />}
      {launchable && <a className="button" href={`/products/${product.slug}/launch`}>Open {product.name}</a>}
      {!launchable && <p role="status">This product is not currently accepting launches from the Sholit directory.</p>}
    </> : <section className="public-panel page-details">
      <p>The registry contains the product name and proposed Sholit address. A product owner still needs to confirm its description, availability, audience, benefits, and destination.</p>
      <p>Proposed address: <code>{product.sholit_domain}</code></p>
      <p>No outbound product link is enabled until the destination is verified.</p>
    </section>}
  </main>;
}
