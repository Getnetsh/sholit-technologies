import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProduct, products } from "../../../products/catalog";
import { ProductOverview } from "../../../products/components";

export function generateStaticParams() {
  return products.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  return product
    ? { title: `${product.name} | የሾሊት ምርቶች`, description: product.summary }
    : { title: "ምርት አልተገኘም | Sholit Products" };
}

export default async function AmharicProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();

  return <ProductOverview product={product} locale="am" />;
}
