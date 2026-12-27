import Link from "next/link";
import { cardBackground, productLinks, productStatus, productText, type Product } from "./product-display";
import { ShareProductButton } from "./share-product-button";
import type { Locale } from "../site-copy";
import { localizedHref } from "../navigation-links";

export function ProductDetailContent({ product, locale }: { product: Product; locale: Locale }) {
  const am = locale === "am";
  const href = (path: string) => localizedHref(path, am);
  const { hasLandingPage, launchable } = productLinks(product);
  const { description, category, tagline, benefits, cta } = productText(product, locale);
  const sharePath = !product.verified || hasLandingPage
    ? href(`/products/${product.slug}`)
    : href(`/products/${product.slug}/coming-soon`);
  const status = productStatus(product, locale);

  return (
    <main id="main" lang={locale} className="shell section subpage public-page product-detail-page">
      <p className="product-detail-back"><Link href={href("/products")}>{am ? "← ወደ ሁሉም ምርቶች" : "← All products"}</Link></p>
      <section className="product-detail-hero" aria-labelledby="product-detail-heading">
        <div className="product-detail-copy">
          <div className="product-detail-title">
            <span className="product-detail-icon-frame" style={cardBackground(product)} aria-hidden="true">
              {product.logo_url ? <img src={product.logo_url} alt="" /> : <span>{product.name.slice(0, 1)}</span>}
            </span>
            <div>
              <p className={`product-detail-status product-state product-status-${status.key}`} role="status">{status.label}</p>
              <h1 id="product-detail-heading">{product.name}</h1>
            </div>
          </div>
          {category && <p className="product-detail-category">{category}</p>}
          {tagline && <p className="product-detail-tagline">{tagline}</p>}
          <p className="product-detail-description">{description}</p>
          {product.audience && <p className="product-detail-audience"><strong>{am ? "ለሚከተሉት፦" : "For:"}</strong> {product.audience}</p>}
          {!product.verified && <p className="product-detail-notice">{am ? "የምርቱ ዝርዝር እና መገኘቱ እየተረጋገጠ ነው።" : "Product details and availability are being verified."}</p>}
          {product.verified && hasLandingPage && !launchable && <p className="product-detail-notice" role="status">{am ? "የውጭ ምርት አገናኝ የለም።" : "No external product link is available."}</p>}
          <div className="product-detail-actions">
            {launchable && <a className="button" href={`/products/${product.slug}/launch`} target="_blank" rel="noopener noreferrer">
              {cta}<span aria-hidden="true"> ↗</span><span className="visually-hidden">{am ? " (በአዲስ ትር ይከፈታል)" : " (opens in a new tab)"}</span>
            </a>}
            {product.verified && !hasLandingPage && <Link className="button" href={href(`/products/${product.slug}/coming-soon`)}>
              {am ? "በቅርቡ ስለሚመጣው ይወቁ" : "See what’s coming"} <span aria-hidden="true">→</span>
            </Link>}
            {product.slug !== "yeneguday" && <ShareProductButton name={product.name} description={description} path={sharePath} locale={locale} />}
          </div>
        </div>
        <figure className="product-detail-art" style={cardBackground(product)}>
          {product.image_url
            ? <img src={product.image_url} alt={product.image_alt ?? ""} />
            : <span className="product-detail-art-mark" aria-hidden="true">
              {product.logo_url ? <img src={product.logo_url} alt="" /> : product.name.slice(0, 1)}
            </span>}
        </figure>
      </section>
      {!!benefits.length && <section className="product-detail-benefits" aria-labelledby="product-benefits-heading">
        <h2 id="product-benefits-heading">{am ? "ጥቅሞች" : "Benefits"}</h2>
        <ul>{benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}</ul>
      </section>}
    </main>
  );
}
