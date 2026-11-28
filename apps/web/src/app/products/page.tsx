import Link from "next/link";
import type { Metadata } from "next";
import { apiRequest } from "../content-api";
import { productBranding } from "./product-branding";

export const metadata: Metadata = {
  title: "Products | Sholit Technologies",
  description: "Explore products in the Sholit ecosystem.",
};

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
  availability: string | null;
  verified: boolean;
  external_enabled: boolean;
};

const directoryDescriptions: Record<string, string> = {
  dagu: "Private messaging, voice and video calls, and online meetings.",
  yeneta: "An offline-first way to learn Amharic Fidel, Ge’ez numerals, and the Ethiopian calendar.",
  yeneguday: "This listing is managed by Sholit. Its external page is not linked from this directory.",
  melaex: "Send parcels, carry cargo, and share rides with verified people.",
  zmove: "Ride booking and driver services for Addis Ababa.",
  zflow: "Create documents, spreadsheets, presentations, and work with PDFs online.",
  afalig: "Browse local homes, vehicles, jobs, and marketplace listings.",
  sholgo: "A bus travel service for discovering departures and managing journeys.",
};

export default async function ProductsPage() {
  const response = await apiRequest("/api/v1/products");
  const products = response?.ok ? (await response.json() as { items: Product[] }).items : undefined;
  return <main id="main" className="shell section subpage public-page">
    <header className="section-intro"><div><p className="eyebrow">Sholit ecosystem</p><h1>Products</h1>
      <p>Explore products across the Sholit ecosystem. Open a product’s landing page in a new tab or view its Sholit directory profile.</p>
    </div></header>
    {!products && <p role="status">The product directory is temporarily unavailable.</p>}
    {products?.length === 0 && <p>No products have been published yet.</p>}
    {products && <div className="product-directory page-details">
      {products.map((product) => <article className="product-card public-panel" key={product.slug}>
        <div className="product-card-top"><span className="product-icon-frame" aria-hidden="true">
          {productBranding[product.slug]?.icon ? <img className="product-icon" src={productBranding[product.slug].icon} alt="" /> : <span className="product-monogram">{product.name.slice(0, 1)}</span>}
        </span>
          <span className="product-state">{product.verified ? (product.availability?.replaceAll("_", " ") ?? "Listed") : "Sholit product"}</span></div>
        {product.category && <p className="customer-category">{product.category}</p>}
        <h2>{product.name}</h2>
        {product.tagline && <p className="product-tagline">{product.tagline}</p>}
        <p className="product-description">{product.verified && product.description ? product.description : directoryDescriptions[product.slug] ?? "A product in the Sholit ecosystem."}</p>
        <div className="product-card-actions">
          {product.external_enabled && product.destination_url
            ? <a className="button" href={`/products/${product.slug}/launch`} target="_blank" rel="noopener noreferrer">{productBranding[product.slug]?.cta ?? `Open ${product.name}`}<span aria-hidden="true"> ↗</span><span className="visually-hidden"> (opens in a new tab)</span></a>
            : <span className="product-link-disabled" role="status">External link unavailable</span>}
          <Link className="product-overview-link" href={`/products/${product.slug}`}>Product overview <span aria-hidden="true">→</span></Link>
        </div>
      </article>)}
    </div>}
  </main>;
}
