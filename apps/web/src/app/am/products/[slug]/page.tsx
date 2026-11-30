import { productShareImage } from "../../../og/og-card";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { apiRequest } from "../../../content-api";
import { productText, type Product } from "../../../products/product-display";
import { ProductDetailContent } from "../../../products/product-detail-content";

type Props = { params: Promise<{ slug: string }> };
async function loadProduct(slug: string): Promise<Product | undefined> { const response = await apiRequest(`/api/v1/products/${slug}`); if (!response?.ok) return; return await response.json() as Product; }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params; const product = await loadProduct(slug); if (!product) return {};
  const text = productText(product, "am").description;
  const image = slug === "yeneguday" ? undefined : product.image_url ?? productShareImage(slug);
  return { title: `${product.name} | ሾሊት ቴክኖሎጂስ`, description: text, alternates: { languages: { am: `/am/products/${slug}`, en: `/products/${slug}` } }, openGraph: { title: product.name, description: text, ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: `${product.name} ምስል` }] } : {}) }, twitter: { card: image ? "summary_large_image" : "summary", title: product.name, description: text, ...(image ? { images: [image] } : {}) } };
}

export default async function AmharicProductDetail({ params }: Props) {
  const { slug } = await params; const product = await loadProduct(slug); if (!product) notFound();
  return <ProductDetailContent product={product} locale="am" />;
}
