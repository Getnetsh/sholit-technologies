import { productShareImage } from "../../../og/og-card";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiRequest } from "../../../content-api";
import { cardBackground, productLinks, productText, type Product } from "../../../products/product-display";
import { ShareProductButton } from "../../../products/share-product-button";

type Props = { params: Promise<{ slug: string }> };
async function loadProduct(slug: string): Promise<Product | undefined> { const response = await apiRequest(`/api/v1/products/${slug}`); if (!response?.ok) return; return await response.json() as Product; }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params; const product = await loadProduct(slug); if (!product) return {};
  const text = productText(product, "am").description;
  const image = slug === "yeneguday" ? undefined : product.image_url ?? productShareImage(slug);
  return { title: `${product.name} | ሾሊት ቴክኖሎጂስ`, description: text, alternates: { languages: { am: `/am/products/${slug}`, en: `/products/${slug}` } }, openGraph: { title: product.name, description: text, ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: `${product.name} ምስል` }] } : {}) }, twitter: { card: image ? "summary_large_image" : "summary", title: product.name, description: text, ...(image ? { images: [image] } : {}) } };
}

export default async function AmharicProductDetail({ params }: Props) {
  const { slug } = await params; const product = await loadProduct(slug); if (!product) notFound();
  const { hasLandingPage, launchable } = productLinks(product);
  const { description, category, tagline, benefits, cta } = productText(product, "am");
  const status = ({ active: "ዝግጁ", beta: "የሙከራ ስሪት", coming_soon: "በቅርቡ ይመጣል", maintenance: "በጥገና ላይ", unavailable: "ለጊዜው አይገኝም" } as Record<string, string>)[product.availability ?? ""] ?? (hasLandingPage ? "የምርት ድረ ገጽ" : "በቅርቡ ይመጣል");
  const sharePath = hasLandingPage ? `/am/products/${slug}` : `/am/products/${slug}/coming-soon`;
  return <main id="main" lang="am" className="shell section subpage public-page">
    <p><Link href="/am/products">← ወደ ሁሉም ምርቶች</Link></p>
    <div className="product-detail-title"><span className="product-detail-icon-frame" style={cardBackground(product)} aria-hidden="true">{product.logo_url ? <img src={product.logo_url} alt="" /> : <span>{product.name.slice(0, 1)}</span>}</span><div><p className="eyebrow">{status}</p><h1>{product.name}</h1></div></div>
    {category && <p className="customer-category">{category}</p>}{tagline && <p>{tagline}</p>}
    <p>{description}</p>
    {product.audience && <p><strong>ለሚከተሉት፦</strong> {product.audience}</p>}
    {!!benefits.length && <section className="page-details"><h2>ጥቅሞች</h2><ul>{benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}</ul></section>}
    {product.image_url && <img src={product.image_url} alt={product.image_alt ?? ""} className="page-details" />}
    <div className="product-detail-actions">{launchable && <a className="button" href={`/products/${slug}/launch`} target="_blank" rel="noopener noreferrer">{cta}<span aria-hidden="true"> ↗</span></a>}
      {!hasLandingPage && <Link className="button" href={`/am/products/${slug}/coming-soon`}>በቅርቡ ስለሚመጣው ይወቁ <span aria-hidden="true">→</span></Link>}
      {hasLandingPage && !launchable && <p role="status">የውጭ ምርት አገናኝ የለም።</p>}
      {slug !== "yeneguday" && <ShareProductButton name={product.name} description={description} path={sharePath} locale="am" />}</div>
  </main>;
}
