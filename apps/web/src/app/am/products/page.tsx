import type { Metadata } from "next";
import Link from "next/link";
import { apiRequest } from "../../content-api";
import { siteCopy } from "../../site-copy-server";
import { productBranding } from "../../products/product-branding";
import { productAm, productCtaAm } from "../../products/product-am";
import { ShareProductButton } from "../../products/share-product-button";

export const metadata: Metadata = { title: "ምርቶች | ሾሊት ቴክኖሎጂስ", description: "የሾሊት ምህዳር ውስጥ ያሉ ምርቶችን ያስሱ።", alternates: { languages: { am: "/am/products", en: "/products" } } };
type Product = { slug: string; name: string; destination_url: string | null; category: string | null; tagline: string | null; description: string | null; verified: boolean; external_enabled: boolean; landing_page_available: boolean };

export default async function AmharicProductsPage() {
  const c = await siteCopy("am");
  const response = await apiRequest("/api/v1/products");
  const products = response?.ok ? (await response.json() as { items: Product[] }).items : undefined;
  return <main id="main" lang="am" className="shell section subpage public-page">
    <p><Link href="/am">← ወደ ዋናው ገጽ</Link></p>
    <header className="section-intro"><div>{c("products.eyebrow") && <p className="eyebrow">{c("products.eyebrow")}</p>}<h1>{c("products.title")}</h1>{c("products.intro") && <p>{c("products.intro")}</p>}</div></header>
    {!products && <p role="status">የምርቶች ዝርዝር ለጊዜው አይገኝም።</p>}
    {products?.length === 0 && <p>ገና የታተሙ ምርቶች የሉም።</p>}
    {products && <div className="product-directory page-details">{products.map((product) => {
      const translated = productAm[product.slug];
      const description = translated?.description ?? "የዚህ ምርት ዝርዝር መረጃ በአማርኛ እየተዘጋጀ ነው።";
      const hasLandingPage = product.landing_page_available && Boolean(product.destination_url);
      const brand = productBranding[product.slug];
      const sharePath = hasLandingPage ? `/am/products/${product.slug}` : `/am/products/${product.slug}/coming-soon`;
      return <article className="product-card public-panel" key={product.slug}>
        <div className="product-card-preview">{brand?.shareImage && <img className="product-card-preview-image" src={brand.shareImage} alt="" />}<span className="product-card-preview-shade" aria-hidden="true" />
          <div className="product-card-preview-top"><span className="product-icon-frame" aria-hidden="true">{brand?.icon ? <img className="product-icon" src={brand.icon} alt="" /> : <span className="product-monogram">{product.name.slice(0, 1)}</span>}</span><span className="product-state">{hasLandingPage ? "የምርት ድረ ገጽ" : "በቅርቡ ይመጣል"}</span></div>
        </div><div className="product-card-content">{(translated?.category ?? (product.verified && product.category ? "ምድብ" : "")) && <p className="customer-category">{translated?.category ?? "ምድብ"}</p>}
          <h2>{product.name}</h2>{translated?.tagline && <p className="product-tagline">{translated.tagline}</p>}<p className="product-description">{description}</p>
          <div className="product-card-actions">{product.external_enabled && hasLandingPage
            ? <a className="button" href={`/products/${product.slug}/launch`} target="_blank" rel="noopener noreferrer">{productCtaAm[product.slug] ?? "የምርት ድረ ገጹን ይክፈቱ"}<span aria-hidden="true"> ↗</span><span className="visually-hidden"> (በአዲስ ትር ይከፈታል)</span></a>
            : !hasLandingPage ? <Link className="button" href={`/am/products/${product.slug}/coming-soon`}>በቅርቡ ይመጣል <span aria-hidden="true">→</span></Link> : <span className="product-link-disabled" role="status">ውጫዊ አገናኙ አልተከፈተም</span>}
            {product.slug !== "yeneguday" && <ShareProductButton name={product.name} description={description} path={sharePath} locale="am" />}
            <Link className="product-overview-link" href={`/am/products/${product.slug}`}>የምርት መግለጫ <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </article>;
    })}</div>}
  </main>;
}
