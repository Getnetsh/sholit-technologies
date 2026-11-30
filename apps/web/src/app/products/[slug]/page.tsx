import { productShareImage } from "../../og/og-card";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { apiRequest } from "../../content-api";
import { productText, type Product } from "../product-display";
import { ProductDetailContent } from "../product-detail-content";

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
  return <ProductDetailContent product={product} locale="en" />;
}
