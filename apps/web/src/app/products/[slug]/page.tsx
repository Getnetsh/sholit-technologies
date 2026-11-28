import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProduct, products } from "../catalog";
import { ProductOverview } from "../components";

export function generateStaticParams() {
  return products.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  return product
    ? { title: `${product.name} | Sholit Products`, description: product.summary }
    : { title: "Product not found | Sholit Products" };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();

  return <ProductOverview product={product} />;
}
