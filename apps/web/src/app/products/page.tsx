import Link from "next/link";
import type { Metadata } from "next";
import { apiRequest } from "../content-api";

export const metadata: Metadata = {
  title: "Products | Sholit Technologies",
  description: "Explore products in the Sholit ecosystem.",
};

type Product = {
  slug: string;
  name: string;
  sholit_domain: string;
  category: string | null;
  tagline: string | null;
  description: string | null;
  audience: string | null;
  benefits: string[];
  availability: string | null;
  verified: boolean;
};

export default async function ProductsPage() {
  const response = await apiRequest("/api/v1/products");
  const products = response?.ok ? (await response.json() as { items: Product[] }).items : undefined;
  return <main id="main" className="shell section subpage public-page">
    <header className="section-intro"><div><p className="eyebrow">Sholit ecosystem</p><h1>Products</h1>
      <p>Explore the products listed in the Sholit registry. Product information and destinations are confirmed by an administrator before launch links are enabled.</p>
    </div></header>
    {!products && <p role="status">The product directory is temporarily unavailable.</p>}
    {products?.length === 0 && <p>No products have been published yet.</p>}
    {products && <div className="service-grid page-details">
      {products.map((product) => <article className="service public-panel" key={product.slug}>
        <p className="eyebrow">{product.verified ? (product.availability?.replaceAll("_", " ") ?? "Availability not set") : "Details pending verification"}</p>
        {product.category && <p className="customer-category">{product.category}</p>}
        <h2><Link href={`/products/${product.slug}`}>{product.name}</Link></h2>
        {product.verified && product.tagline && <p>{product.tagline}</p>}
        <p>{product.verified && product.description ? product.description : "Product details are being confirmed with the product team."}</p>
        {product.verified && product.audience && <p><strong>For:</strong> {product.audience}</p>}
        <Link href={`/products/${product.slug}`}>{product.verified ? "View product" : "View registry status"}</Link>
      </article>)}
    </div>}
  </main>;
}
