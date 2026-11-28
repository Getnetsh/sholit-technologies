"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ShareProductButton } from "./products/share-product-button";

type ProductCarouselItem = {
  slug: string; name: string; description: string; category?: string;
  icon?: string; shareImage?: string; status: string;
  detailPath: string; actionPath?: string; actionLabel?: string;
  external: boolean; sharePath: string; shareAllowed: boolean; locale: "en" | "am";
};

export function ProductCarousel({ products, locale }: { products: ProductCarouselItem[]; locale: "en" | "am" }) {
  const track = useRef<HTMLDivElement>(null);
  const [canBack, setCanBack] = useState(false);
  const [canForward, setCanForward] = useState(true);
  const am = locale === "am";

  function updateControls() {
    const element = track.current;
    if (!element) return;
    setCanBack(element.scrollLeft > 4);
    setCanForward(element.scrollLeft + element.clientWidth < element.scrollWidth - 4);
  }

  function move(direction: -1 | 1) {
    const element = track.current;
    if (!element) return;
    element.scrollBy({ left: direction * element.clientWidth * .82, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  return <>
    <div className="product-carousel-controls">
      <span aria-live="polite">{am ? `${products.length} ምርቶች` : `${products.length} products`}</span>
      <div><button type="button" aria-label={am ? "ወደ ኋላ ምርቶች" : "Previous products"} onClick={() => move(-1)} disabled={!canBack}>←</button><button type="button" aria-label={am ? "ወደፊት ምርቶች" : "Next products"} onClick={() => move(1)} disabled={!canForward}>→</button></div>
    </div>
    <div className="product-carousel-track" ref={track} onScroll={updateControls}>
      {products.map((product) => <article className="product-showcase-card" key={product.slug}>
        <Link className="product-showcase-art" href={product.detailPath} aria-label={`${product.name} ${am ? "ዝርዝር" : "overview"}`}>
          {product.shareImage && <img className="product-showcase-image" src={product.shareImage} alt="" loading="lazy" />}
          <span className="product-showcase-shade" aria-hidden="true" />
          <span className="product-icon-frame">{product.icon ? <img className="product-icon" src={product.icon} alt="" /> : <span className="product-monogram">{product.name.slice(0, 1)}</span>}</span>
          <span className="product-state">{product.status}</span>
        </Link>
        <div className="product-showcase-card-content">
          {product.category && <p className="customer-category">{product.category}</p>}
          <h3><Link href={product.detailPath}>{product.name}</Link></h3>
          <p>{product.description}</p>
          <div className="product-showcase-card-actions">
            {product.actionPath && <Link className="button" href={product.actionPath} target={product.external ? "_blank" : undefined} rel={product.external ? "noopener noreferrer" : undefined}>{product.actionLabel}{product.external && <span aria-hidden="true"> ↗</span>}{product.external && <span className="visually-hidden"> (opens in a new tab)</span>}</Link>}
            {!product.actionPath && <Link className="product-overview-link" href={product.detailPath}>{am ? "የምርት መግለጫ" : "Product overview"} <span aria-hidden="true">→</span></Link>}
            {product.shareAllowed && <ShareProductButton name={product.name} description={product.description} path={product.sharePath} locale={locale} />}
          </div>
        </div>
      </article>)}
    </div>
  </>;
}
