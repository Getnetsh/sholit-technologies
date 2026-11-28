import Link from "next/link";
import { apiRequest } from "./content-api";

type Product = { slug: string; name: string; tagline: string | null; description: string | null; verified: boolean; availability: string | null };

export async function ProductShowcase() {
  const response = await apiRequest("/api/v1/products");
  if (!response?.ok) return null;
  const { items } = await response.json() as { items: Product[] };
  if (!items.length) return null;
  return <section className="customer-section" aria-labelledby="product-showcase-title">
    <div className="mockup-shell">
      <div className="customer-section-heading">
        <div><h2 id="product-showcase-title">Products in the Sholit ecosystem</h2><p>One product directory for the tools and services Sholit teams are confirming.</p></div>
        <Link className="customer-text-link" href="/products">Explore all products <span aria-hidden="true">→</span></Link>
      </div>
      <div className="service-grid">
        {items.slice(0, 4).map((product) => <article className="service public-panel" key={product.slug}>
          <p className="eyebrow">{product.verified ? (product.availability?.replaceAll("_", " ") ?? "Availability not set") : "Details pending verification"}</p>
          <h3><Link href={`/products/${product.slug}`}>{product.name}</Link></h3>
          <p>{product.verified ? product.tagline ?? product.description ?? "" : "Product information is being confirmed with its owner."}</p>
        </article>)}
      </div>
    </div>
  </section>;
}
