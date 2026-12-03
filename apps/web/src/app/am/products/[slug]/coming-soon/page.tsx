import { productShareImage } from "../../../../og/og-card";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiRequest } from "../../../../content-api";
import { productText, type Product } from "../../../../products/product-display";
import { ShareProductButton } from "../../../../products/share-product-button";
import { ProductInterestForm } from "../../../../products/[slug]/coming-soon/product-interest-form";

type Props = { params: Promise<{ slug: string }> };
async function loadProduct(slug: string): Promise<Product | undefined> { const response = await apiRequest(`/api/v1/products/${slug}`); if (!response?.ok) return; return await response.json() as Product; }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params; const product = await loadProduct(slug); if (!product?.verified) return {};
  const description = `${product.name} ምርት ለማስተዋወቅ የተዘጋጀ ገጽ እየተሠራ ነው። ዝማኔ ይጠይቁ፤ ገጹ ሲዘጋጅ እናሳውቅዎታለን።`;
  const image = slug === "yeneguday" ? undefined : productShareImage(slug);
  return { title: `${product.name} በቅርቡ ይመጣል | ሾሊት ቴክኖሎጂስ`, description, robots: { index: false, follow: true }, alternates: { languages: { am: `/am/products/${slug}/coming-soon`, en: `/products/${slug}/coming-soon` } }, openGraph: { title: `${product.name} በቅርቡ ይመጣል`, description, ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: `${product.name} ምስል` }] } : {}) }, twitter: { card: image ? "summary_large_image" : "summary", title: `${product.name} በቅርቡ ይመጣል`, description, ...(image ? { images: [image] } : {}) } };
}

export default async function AmharicProductComingSoon({ params }: Props) {
  const { slug } = await params; const product = await loadProduct(slug); if (!product || !product.verified) notFound(); if (product.landing_page_available && product.destination_url) notFound();
  const { description } = productText(product, "am");
  const icon = product.logo_url;
  return <main id="main" lang="am" className="product-coming-soon shell section public-page">
    <Link className="coming-soon-back" href="/am/products"><span aria-hidden="true">←</span> ወደ ሾሊት ምርቶች ይመለሱ</Link>
    <div className="coming-soon-layout"><section className="coming-soon-story" aria-labelledby="coming-soon-title">
      <p className="coming-soon-kicker"><span aria-hidden="true" /> አዲስ የሾሊት ልምድ በቅርቡ ይመጣል</p>
      <div className="coming-soon-product-mark" aria-hidden="true">{icon ? <img src={icon} alt="" /> : <span>{product.name.slice(0, 1)}</span>}</div>
      <p className="eyebrow">የሾሊት ምርት</p><h1 id="coming-soon-title">{product.name}<span> በቅርቡ ይመጣል።</span></h1>
      <p className="coming-soon-description">{description}</p>
      <div className="coming-soon-expectation"><span className="coming-soon-spark" aria-hidden="true">✦</span><div><h2>ለዚህ ምርት የተዘጋጀ ገጽ</h2><p>ምርቱ ምን እንደሚያደርግ ለማወቅ፣ መቼ እንደሚዘጋጅ ለማየት እና ቀጣዩን እርምጃ ለመውሰድ የሚያግዝ ገጽ እያዘጋጀን ነው።</p></div></div>
      <p className="coming-soon-timing">የሚጀምርበት ቀን ገና አልተወሰነም። መልዕክት ይተዉልን፤ ገጹ ሲዘጋጅ እናሳውቅዎታለን።</p>
    </section>
    <aside className="coming-soon-panel" aria-labelledby="product-interest-title"><div className="coming-soon-panel-heading"><span className="coming-soon-mail" aria-hidden="true">✉</span><div><p className="eyebrow">ዝማኔዎችን ይከታተሉ</p><h2 id="product-interest-title">ስለ {product.name} ማወቅ ይፈልጋሉ?</h2></div></div>
      <p>አጭር መልዕክት ይላኩልን። አዲስ መረጃ ሲኖር የሾሊት ቡድን ሊያገኝዎት ይችላል።</p><ProductInterestForm productName={product.name} locale="am" /><small className="coming-soon-privacy">የግል መረጃዎ ስለዚህ የምርት ጥያቄ ለመመለስ ብቻ ይጠቅማል።</small>
    </aside></div>
    <footer className="coming-soon-footer"><span>የሾሊት ቴክኖሎጂስ ምህዳር አካል</span><span className="coming-soon-footer-actions">{slug !== "yeneguday" && <ShareProductButton name={product.name} description={description} path={`/am/products/${slug}/coming-soon`} locale="am" />}<Link href="/am">ወደ sholit.com ይመለሱ <span aria-hidden="true">↗</span></Link></span></footer>
  </main>;
}
