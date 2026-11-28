import Link from "next/link";
import { apiRequest } from "./content-api";
import { productAm, productCtaAm } from "./products/product-am";
import { productBranding, productDescriptions } from "./products/product-branding";
import { ProductCarousel } from "./product-carousel";

type Product = {
  slug: string; name: string; tagline: string | null; description: string | null;
  category: string | null; verified: boolean; availability: string | null;
  destination_url: string | null; landing_page_available: boolean; external_enabled: boolean;
};

export async function ProductShowcase({ locale = "en" }: { locale?: "en" | "am" }) {
  const response = await apiRequest("/api/v1/products");
  if (!response?.ok) return null;
  const { items } = await response.json() as { items: Product[] };
  if (!items.length) return null;
  const am = locale === "am";
  const products = items.map((product) => {
    const hasLandingPage = product.landing_page_available && Boolean(product.destination_url);
    const launchable = hasLandingPage && product.external_enabled && product.slug !== "yeneguday";
    return {
      slug: product.slug,
      name: product.name,
      description: am
        ? productAm[product.slug]?.description ?? "የዚህ ምርት መረጃ በአማርኛ እየተዘጋጀ ነው።"
        : product.verified ? product.description ?? product.tagline ?? productDescriptions[product.slug] ?? "Explore a product in the Sholit ecosystem."
          : productDescriptions[product.slug] ?? "Product information is being confirmed with its owner.",
      category: am ? productAm[product.slug]?.category : product.category ?? undefined,
      icon: productBranding[product.slug]?.icon,
      shareImage: productBranding[product.slug]?.shareImage,
      status: am ? hasLandingPage ? "የምርት ድረ ገጽ" : "በቅርቡ ይመጣል" : hasLandingPage ? "Product website" : "Coming soon",
      detailPath: `${am ? "/am" : ""}/products/${product.slug}`,
      actionPath: launchable ? `/products/${product.slug}/launch` : !hasLandingPage ? `${am ? "/am" : ""}/products/${product.slug}/coming-soon` : undefined,
      actionLabel: launchable ? (am ? productCtaAm[product.slug] ?? "ድረ ገጹን ይክፈቱ" : productBranding[product.slug]?.cta ?? `Open ${product.name}`) : !hasLandingPage ? (am ? "በቅርቡ ይመጣል" : "Coming soon") : undefined,
      external: launchable,
      sharePath: `${am ? "/am" : ""}/products/${product.slug}${hasLandingPage ? "" : "/coming-soon"}`,
      shareAllowed: product.slug !== "yeneguday",
      locale,
    };
  });
  return <section className={`customer-section product-showcase${am ? " product-showcase-am" : ""}`} aria-labelledby="product-showcase-title" lang={am ? "am" : "en"}>
    <div className="mockup-shell">
      <div className="customer-section-heading">
        <div><p className="showcase-eyebrow">{am ? "የሾሊት ምህዳር" : "Explore the ecosystem"}</p><h2 id="product-showcase-title">{am ? "የሾሊት ምርቶች" : "Products built for everyday work"}</h2><p>{am ? "የሾሊት ምርቶችን ይመልከቱ፤ ዝግጁ ሲሆኑ በቀጥታ ወደ ድረ ገጻቸው ይሂዱ።" : "Browse Sholit products, see what each one offers, and go straight to its product website when it’s ready."}</p></div>
        <Link className="customer-text-link" href={`${am ? "/am" : ""}/products`}>{am ? "ሁሉንም ምርቶች ይመልከቱ" : "View all products"} <span aria-hidden="true">→</span></Link>
      </div>
      <ProductCarousel products={products} locale={locale} />
    </div>
  </section>;
}
