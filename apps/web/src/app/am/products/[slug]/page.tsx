import { productShareImage } from "../../../og/og-card";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiRequest } from "../../../content-api";
import { productBranding } from "../../../products/product-branding";
import { productAm, productCtaAm } from "../../../products/product-am";
import { ShareProductButton } from "../../../products/share-product-button";

type Product = { slug: string; name: string; sholit_domain: string; destination_url: string | null; category: string | null; tagline: string | null; description: string | null; audience: string | null; benefits: string[]; logo_url: string | null; logo_alt: string | null; image_url: string | null; image_alt: string | null; availability: string | null; verified: boolean; external_enabled: boolean; landing_page_available: boolean };
type Props = { params: Promise<{ slug: string }> };
async function loadProduct(slug: string): Promise<Product | undefined> { const response = await apiRequest(`/api/v1/products/${slug}`); if (!response?.ok) return; return await response.json() as Product; }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params; const product = await loadProduct(slug); if (!product) return {};
  const text = productAm[slug]?.description ?? "የምርቱ መረጃ በአማርኛ እየተዘጋጀ ነው።";
  const image = slug === "yeneguday" ? undefined : product.image_url ?? productShareImage(slug);
  return { title: `${product.name} | ሾሊት ቴክኖሎጂስ`, description: text, alternates: { languages: { am: `/am/products/${slug}`, en: `/products/${slug}` } }, openGraph: { title: product.name, description: text, ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: `${product.name} ምስል` }] } : {}) }, twitter: { card: image ? "summary_large_image" : "summary", title: product.name, description: text, ...(image ? { images: [image] } : {}) } };
}

export default async function AmharicProductDetail({ params }: Props) {
  const { slug } = await params; const product = await loadProduct(slug); if (!product) notFound();
  const am = productAm[slug]; const hasLandingPage = product.landing_page_available && Boolean(product.destination_url); const launchable = product.external_enabled && hasLandingPage;
  const description = am?.description ?? "የምርቱ ዝርዝር መረጃ በአማርኛ እየተዘጋጀ ነው።";
  const status = product.verified ? ({ available: "ዝግጁ", coming_soon: "በቅርቡ ይመጣል", in_development: "በልማት ላይ", beta: "የሙከራ ስሪት", paused: "ለጊዜው ቆሟል" }[product.availability ?? ""] ?? "ሁኔታው አልተገለጸም") : "ዝርዝሮቹ ገና አልተረጋገጡም";
  const sharePath = hasLandingPage ? `/am/products/${slug}` : `/am/products/${slug}/coming-soon`;
  return <main id="main" lang="am" className="shell section subpage public-page">
    <p><Link href="/am/products">← ወደ ሁሉም ምርቶች</Link></p>
    <div className="product-detail-title"><span className="product-detail-icon-frame" aria-hidden="true">{productBranding[slug]?.icon ? <img src={productBranding[slug].icon} alt="" /> : <span>{product.name.slice(0, 1)}</span>}</span><div><p className="eyebrow">{status}</p><h1>{product.name}</h1></div></div>
    {product.verified ? <>
      {am?.category && <p className="customer-category">{am.category}</p>}{am?.tagline && <p>{am.tagline}</p>}
      <p>{description}</p>
      {product.audience && <p><strong>ለሚከተሉት፦</strong> {product.audience}</p>}
      {!!am?.benefits.length && <section className="page-details"><h2>ጥቅሞች</h2><ul>{am.benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}</ul></section>}
      {product.logo_url && <img src={product.logo_url} alt={product.logo_alt || `${product.name} አርማ`} width={160} height={100} />}
      {product.image_url && <img src={product.image_url} alt={product.image_alt ?? ""} className="page-details" />}
      <div className="product-detail-actions">{launchable && <a className="button" href={`/products/${slug}/launch`} target="_blank" rel="noopener noreferrer">{productCtaAm[slug] ?? "የምርት ድረ ገጹን ይክፈቱ"}<span aria-hidden="true"> ↗</span></a>}
        {!hasLandingPage && <Link className="button" href={`/am/products/${slug}/coming-soon`}>በቅርቡ ስለሚመጣው ይወቁ <span aria-hidden="true">→</span></Link>}
        {hasLandingPage && !launchable && <p role="status">የውጭ አገናኙ በሾሊት ተዘግቷል።</p>}
        {slug !== "yeneguday" && <ShareProductButton name={product.name} description={description} path={sharePath} locale="am" />}</div>
    </> : <section className="public-panel page-details"><p>የምርቱ ስምና የሾሊት አድራሻ ተመዝግበዋል። የምርቱ ባለቤት መግለጫውን፣ ሁኔታውን፣ ተጠቃሚዎቹንና የመድረሻ አገናኙን ማረጋገጥ አለበት።</p><p>የታቀደ አድራሻ፦ <code>{product.sholit_domain}</code></p>
      <div className="product-detail-actions">{launchable && <a className="button" href={`/products/${slug}/launch`} target="_blank" rel="noopener noreferrer">{productCtaAm[slug] ?? "የምርት ድረ ገጹን ይክፈቱ"} ↗</a>}{!hasLandingPage && <Link className="button" href={`/am/products/${slug}/coming-soon`}>በቅርቡ ስለሚመጣው ይወቁ →</Link>}{hasLandingPage && !launchable && <p>የውጭ ምርት አገናኝ የለም።</p>}{slug !== "yeneguday" && <ShareProductButton name={product.name} description={description} path={sharePath} locale="am" />}</div>
    </section>}
  </main>;
}
