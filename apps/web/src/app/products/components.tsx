import Link from "next/link";
import type { Product } from "./catalog";
import { products } from "./catalog";

type Locale = "en" | "am";

const copy = {
  en: {
    ecosystem: "Explore the ecosystem",
    title: "Products built for everyday work",
    directoryTitle: "Products",
    description: "Browse Sholit products, see what each one offers, and go straight to its product website when it’s ready.",
    viewAll: "View all products",
    productWebsite: "Product website",
    preparing: "Details in preparation",
    comingSoon: "Coming soon",
    overview: "Product overview",
    opensNewTab: "(opens in a new tab)",
    back: "All products",
  },
  am: {
    ecosystem: "የሾሊት ምርቶች",
    title: "ለዕለት ተዕለት ሥራ የተዘጋጁ ምርቶች",
    directoryTitle: "ምርቶች",
    description: "የሾሊት ምርቶችን ያስሱ፣ ስለእያንዳንዱ ይወቁ፣ ዝግጁ ሲሆንም ወደ ምርቱ ድረ-ገጽ ይሂዱ።",
    viewAll: "ሁሉንም ምርቶች ይመልከቱ",
    productWebsite: "የምርት ድረ-ገጽ",
    preparing: "መረጃው በመዘጋጀት ላይ",
    comingSoon: "በቅርቡ",
    overview: "የምርት መግለጫ",
    opensNewTab: "(በአዲስ ትር ይከፈታል)",
    back: "ወደ ሁሉም ምርቶች",
  },
} satisfies Record<Locale, Record<string, string>>;

function productPath(product: Product, locale: Locale) {
  const prefix = locale === "am" ? "/am" : "";
  return `${prefix}/products/${product.slug}`;
}

function ProductCards({ locale }: { locale: Locale }) {
  const labels = copy[locale];

  return (
    <ul className="product-card-grid">
      {products.map((product) => (
        <li key={product.slug}>
          <article className={`product-card product-card-${product.slug}`}>
            <div className="product-card-top">
              <span className="product-mark" aria-hidden="true">{product.name.slice(0, 1)}</span>
              <span className={`product-status product-status-${product.status}`}>
                {product.status === "available" ? labels.productWebsite : product.status === "preparing" ? labels.preparing : labels.comingSoon}
              </span>
            </div>
            <h3><Link href={productPath(product, locale)}>{product.name}</Link></h3>
            <p>{product.summary}</p>
            <div className="product-card-actions">
              <Link href={productPath(product, locale)}>{labels.overview} <span aria-hidden="true">{"\u2192"}</span></Link>
              {product.launchUrl && product.actionLabel && (
                <a
                  href={product.launchUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${product.actionLabel} ${labels.opensNewTab}`}
                >
                  {product.actionLabel} <span aria-hidden="true">{"\u2197"}</span>
                </a>
              )}
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}

export function ProductsShowcase({ locale = "en" }: { locale?: Locale }) {
  const labels = copy[locale];
  const directoryPath = locale === "am" ? "/am/products" : "/products";

  return (
    <section className="customer-section products-showcase" aria-labelledby={`products-showcase-title-${locale}`}>
      <div className="mockup-shell">
        <div className="customer-section-heading">
          <div>
            <p className="product-eyebrow">{labels.ecosystem}</p>
            <h2 id={`products-showcase-title-${locale}`}>{labels.title}</h2>
            <p>{labels.description}</p>
          </div>
          <Link className="customer-text-link" href={directoryPath}>
            {labels.viewAll} <span aria-hidden="true">{"\u2192"}</span>
          </Link>
        </div>
        <ProductCards locale={locale} />
      </div>
    </section>
  );
}

export function ProductDirectory({ locale = "en" }: { locale?: Locale }) {
  const labels = copy[locale];

  return (
    <main id="main" className="product-directory-page" lang={locale}>
      <section className="product-directory-hero">
        <div className="mockup-shell">
          <p className="product-eyebrow">{labels.ecosystem}</p>
          <h1>{labels.directoryTitle}</h1>
          <p>{labels.description}</p>
        </div>
      </section>
      <section className="customer-section product-directory-list" aria-label={labels.title}>
        <div className="mockup-shell"><ProductCards locale={locale} /></div>
      </section>
    </main>
  );
}

export function ProductOverview({ product, locale = "en" }: { product: Product; locale?: Locale }) {
  const labels = copy[locale];
  const directoryPath = locale === "am" ? "/am/products" : "/products";

  return (
    <main id="main" className="product-detail-page" lang={locale}>
      <section className="product-detail-content mockup-shell">
        <Link className="product-back-link" href={directoryPath}>{"\u2190"} {labels.back}</Link>
        <span className={`product-status product-status-${product.status}`}>
          {product.status === "available" ? labels.productWebsite : product.status === "preparing" ? labels.preparing : labels.comingSoon}
        </span>
        <div className="product-mark product-mark-large" aria-hidden="true">{product.name.slice(0, 1)}</div>
        <h1>{product.name}</h1>
        <p className="product-detail-summary">{product.summary}</p>
        {product.launchUrl && product.actionLabel && (
          <a
            className="mockup-button"
            href={product.launchUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`${product.actionLabel} ${labels.opensNewTab}`}
          >
            {product.actionLabel} <span aria-hidden="true">{"\u2197"}</span>
          </a>
        )}
      </section>
    </main>
  );
}
