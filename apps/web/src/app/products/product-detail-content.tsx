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
    <main id="main" lang={locale} className="shell section subpage public-page">
      <p><Link href={href("/products")}>{am ? "← ወደ ሁሉም ምርቶች" : "← All products"}</Link></p>
      <div className="product-detail-title">
        <span className="product-detail-icon-frame" style={cardBackground(product)} aria-hidden="true">
          {product.logo_url ? <img src={product.logo_url} alt="" /> : <span>{product.name.slice(0, 1)}</span>}
        </span>
        <div><p className={`eyebrow product-status-label product-status-${status.key}`}>{status.label}</p><h1>{product.name}</h1></div>
      </div>
      {category && <p className="customer-category">{category}</p>}
      {tagline && <p>{tagline}</p>}
      <p>{description}</p>
      {product.audience && <p><strong>{am ? "ለሚከተሉት፦" : "For:"}</strong> {product.audience}</p>}
      {!!benefits.length && <section className="page-details">
        <h2>{am ? "ጥቅሞች" : "Benefits"}</h2>
        <ul>{benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}</ul>
      </section>}
      {product.image_url && <img src={product.image_url} alt={product.image_alt ?? ""} className="page-details" />}
      <div className="product-detail-actions">
        {launchable && <a className="button" href={`/products/${product.slug}/launch`} target="_blank" rel="noopener noreferrer">
          {cta}<span aria-hidden="true"> ↗</span><span className="visually-hidden">{am ? " (በአዲስ ትር ይከፈታል)" : " (opens in a new tab)"}</span>
        </a>}
        {product.verified && !hasLandingPage && <Link className="button" href={href(`/products/${product.slug}/coming-soon`)}>
          {am ? "በቅርቡ ስለሚመጣው ይወቁ" : "See what’s coming"} <span aria-hidden="true">→</span>
        </Link>}
        {!product.verified && <p role="status">{am ? "የምርቱ ዝርዝር እና መገኘቱ እየተረጋገጠ ነው።" : "Product details and availability are being verified."}</p>}
        {product.verified && hasLandingPage && !launchable && <p role="status">{am ? "የውጭ ምርት አገናኝ የለም።" : "No external product link is available."}</p>}
        {product.slug !== "yeneguday" && <ShareProductButton name={product.name} description={description} path={sharePath} locale={locale} />}
      </div>
    </main>
  );
}
