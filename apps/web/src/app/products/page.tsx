import Link from "next/link";
import type { Metadata } from "next";
import { apiRequest } from "../content-api";
import { siteCopy } from "../site-copy-server";
import { cardBackground, productLinks, productStatus, productText, type Product } from "./product-display";
import { ShareProductButton } from "./share-product-button";
import { ClampedText } from "../clamped-text";

export const metadata: Metadata = {
  title: "Products | Sholit Technologies",
  description: "Explore products in the Sholit ecosystem.",
};

export default async function ProductsPage() {
  const c = await siteCopy("en");
  const response = await apiRequest("/api/v1/products");
  const products = response?.ok ? (await response.json() as { items: Product[] }).items : undefined;
  return <main id="main" className="shell section subpage public-page products-page">
    <header className="section-intro"><div>{c("products.eyebrow") && <p className="eyebrow">{c("products.eyebrow")}</p>}<h1>{c("products.title")}</h1>
      {c("products.intro") && <p>{c("products.intro")}</p>}
    </div></header>
    {!products && <p role="status">The product directory is temporarily unavailable.</p>}
    {products?.length === 0 && <p>No products have been published yet.</p>}
    {products && <div className="product-directory page-details">
      {products.map((product) => {
        const { description, category, tagline, cta } = productText(product, "en");
        const { hasLandingPage, launchable } = productLinks(product);
        const status = productStatus(product, "en");
        const sharePath = !product.verified || hasLandingPage
          ? `/products/${product.slug}`
          : `/products/${product.slug}/coming-soon`;
        return <article className="product-card public-panel" key={product.slug}>
          <div className="product-card-preview" style={cardBackground(product)}>
            {product.image_url && <img className="product-card-preview-image" src={product.image_url} alt={product.image_alt ?? ""} />}
            <span className="product-card-preview-shade" aria-hidden="true" />
            <div className="product-card-preview-top"><span className="product-icon-frame" aria-hidden="true">
              {product.logo_url ? <img className="product-icon" src={product.logo_url} alt="" /> : <span className="product-monogram">{product.name.slice(0, 1)}</span>}
            </span>
              <span className={`product-state product-status-${status.key}`}>{status.label}</span></div>
          </div>
          <div className="product-card-content">
            {category && <p className="customer-category">{category}</p>}
            <h2>{product.name}</h2>
            {tagline && <p className="product-tagline">{tagline}</p>}
            <ClampedText className="product-description" text={description} />
            <div className="product-card-actions">
              {launchable
                ? <a className="button" href={`/products/${product.slug}/launch`} target="_blank" rel="noopener noreferrer">{cta}<span aria-hidden="true"> ↗</span><span className="visually-hidden"> (opens in a new tab)</span></a>
                : product.verified && !hasLandingPage
                  ? <Link className="button" href={`/products/${product.slug}/coming-soon`}>Coming soon <span aria-hidden="true">→</span></Link>
                  : product.verified && <span className="product-link-disabled" role="status">External link unavailable</span>}
              {product.slug !== "yeneguday" && <ShareProductButton name={product.name} description={description} path={sharePath} />}
              <Link className="product-overview-link" href={`/products/${product.slug}`}>Product overview <span aria-hidden="true">→</span></Link>
            </div>
          </div>
        </article>;
      })}
    </div>}
  </main>;
}
