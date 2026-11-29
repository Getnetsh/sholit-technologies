import Link from "next/link";
import type { Metadata } from "next";
import { apiRequest } from "../content-api";
import { siteCopy } from "../site-copy-server";
import { productBranding, productDescriptions } from "./product-branding";
import { ShareProductButton } from "./share-product-button";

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
  landing_page_available: boolean;
};

export default async function ProductsPage() {
  const c = await siteCopy("en");
  const response = await apiRequest("/api/v1/products");
  const products = response?.ok ? (await response.json() as { items: Product[] }).items : undefined;
  return <main id="main" className="shell section subpage public-page">
    <header className="section-intro"><div>{c("products.eyebrow") && <p className="eyebrow">{c("products.eyebrow")}</p>}<h1>{c("products.title")}</h1>
      {c("products.intro") && <p>{c("products.intro")}</p>}
    </div></header>
    {!products && <p role="status">The product directory is temporarily unavailable.</p>}
    {products?.length === 0 && <p>No products have been published yet.</p>}
    {products && <div className="product-directory page-details">
      {products.map((product) => {
        const description = product.verified && product.description ? product.description : productDescriptions[product.slug] ?? "A product in the Sholit ecosystem.";
        const hasLandingPage = product.landing_page_available && Boolean(product.destination_url);
        const brand = productBranding[product.slug];
        const sharePath = hasLandingPage ? `/products/${product.slug}` : `/products/${product.slug}/coming-soon`;
        return <article className="product-card public-panel" key={product.slug}>
          <div className="product-card-preview">
            {brand?.shareImage && <img className="product-card-preview-image" src={brand.shareImage} alt="" />}
            <span className="product-card-preview-shade" aria-hidden="true" />
            <div className="product-card-preview-top"><span className="product-icon-frame" aria-hidden="true">
              {brand?.icon ? <img className="product-icon" src={brand.icon} alt="" /> : <span className="product-monogram">{product.name.slice(0, 1)}</span>}
            </span>
              <span className="product-state">{hasLandingPage ? "Product website" : "Coming soon"}</span></div>
          </div>
          <div className="product-card-content">
            {product.category && <p className="customer-category">{product.category}</p>}
            <h2>{product.name}</h2>
            {product.tagline && <p className="product-tagline">{product.tagline}</p>}
            <p className="product-description">{description}</p>
            <div className="product-card-actions">
              {product.external_enabled && hasLandingPage
                ? <a className="button" href={`/products/${product.slug}/launch`} target="_blank" rel="noopener noreferrer">{brand?.cta ?? `Open ${product.name}`}<span aria-hidden="true"> ↗</span><span className="visually-hidden"> (opens in a new tab)</span></a>
                : !hasLandingPage
                  ? <Link className="button" href={`/products/${product.slug}/coming-soon`}>Coming soon <span aria-hidden="true">→</span></Link>
                  : <span className="product-link-disabled" role="status">External link unavailable</span>}
              {product.slug !== "yeneguday" && <ShareProductButton name={product.name} description={description} path={sharePath} />}
              <Link className="product-overview-link" href={`/products/${product.slug}`}>Product overview <span aria-hidden="true">→</span></Link>
            </div>
          </div>
        </article>;
      })}
    </div>}
  </main>;
}
