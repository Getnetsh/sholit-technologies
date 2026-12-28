import Link from "next/link";
import { apiRequest } from "./content-api";
import { productLinks, productStatus, productText, type Product } from "./products/product-display";
import { ProductCarousel } from "./product-carousel";

export async function ProductShowcase({ locale = "en" }: { locale?: "en" | "am" }) {
  const response = await apiRequest("/api/v1/products");
  if (!response?.ok) return null;
  const { items } = await response.json() as { items: Product[] };
  if (!items.length) return null;
  const am = locale === "am";
  const products = items.map((product) => {
    const { hasLandingPage, launchable } = productLinks(product);
    const text = productText(product, locale);
    const status = productStatus(product, locale);
    return {
      slug: product.slug,
      name: product.name,
      description: text.description,
      category: text.category,
      icon: product.logo_url ?? undefined,
      shareImage: product.image_url ?? undefined,
      background: product.card_background ?? undefined,
      status: status.label,
      statusKey: status.key,
      detailPath: `${am ? "/am" : ""}/products/${product.slug}`,
      actionPath: launchable ? `/products/${product.slug}/launch` : product.verified && !hasLandingPage ? `${am ? "/am" : ""}/products/${product.slug}/coming-soon` : undefined,
      actionLabel: launchable ? text.cta : product.verified && !hasLandingPage ? (am ? "በቅርቡ ይመጣል" : "Coming soon") : undefined,
      external: launchable,
      sharePath: `${am ? "/am" : ""}/products/${product.slug}${!product.verified || hasLandingPage ? "" : "/coming-soon"}`,
      shareAllowed: product.slug !== "yeneguday",
      locale,
    };
  });
  return <section className={`customer-section product-showcase${am ? " product-showcase-am" : ""}`} aria-labelledby="product-showcase-title" lang={am ? "am" : "en"}>
    <div className="mockup-shell">
      <div className="customer-section-heading">
        <div className="product-showcase-heading-copy">
          <div className="product-showcase-heading-title">
            <p className="showcase-eyebrow">{am ? "የሾሊት ምህዳር" : "Explore the ecosystem"}</p>
            <h2 id="product-showcase-title">{am ? "የሾሊት ምርቶች" : "Products built for everyday work"}</h2>
          </div>
          <p>{am ? "የሾሊት ምርቶችን ይመልከቱ፤ ዝግጁ ሲሆኑ በቀጥታ ወደ ድረ ገጻቸው ይሂዱ።" : "Browse Sholit products, see what each one offers, and go straight to its product website when it’s ready."}</p>
        </div>
        <Link className="customer-text-link" href={`${am ? "/am" : ""}/products`}>{am ? "ሁሉንም ምርቶች ይመልከቱ" : "View all products"} <span aria-hidden="true">→</span></Link>
      </div>
      <ProductCarousel products={products} locale={locale} />
    </div>
  </section>;
}
