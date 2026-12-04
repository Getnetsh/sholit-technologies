"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ShareProductButton } from "./products/share-product-button";
import { ClampedText } from "./clamped-text";
import type { ProductStatusKey } from "./products/product-display";

type ProductCarouselItem = {
  slug: string; name: string; description: string; category?: string;
  icon?: string; shareImage?: string; background?: string; status: string;
  statusKey: ProductStatusKey;
  detailPath: string; actionPath?: string; actionLabel?: string;
  external: boolean; sharePath: string; shareAllowed: boolean; locale: "en" | "am";
};

const AUTO_ADVANCE_MS = 5200;

export function ProductCarousel({ products, locale }: { products: ProductCarouselItem[]; locale: "en" | "am" }) {
  const track = useRef<HTMLDivElement>(null);
  const [canBack, setCanBack] = useState(false);
  const [canForward, setCanForward] = useState(false);
  const [visible, setVisible] = useState({ first: 1, last: products.length });
  const [playing, setPlaying] = useState(false);
  const [held, setHeld] = useState({ hover: false, focus: false, offscreen: false, hidden: false });
  const [tick, setTick] = useState(0);
  const lastInteraction = useRef(0);
  const am = locale === "am";
  const scrollable = canBack || canForward;
  const paused = !playing || held.hover || held.focus || held.offscreen || held.hidden;

  function updateControls() {
    const element = track.current;
    if (!element) return;
    setCanBack(element.scrollLeft > 4);
    setCanForward(element.scrollLeft + element.clientWidth < element.scrollWidth - 4);
    const bounds = element.getBoundingClientRect();
    const shown = Array.from(element.children).flatMap((card, index) => {
      const rect = card.getBoundingClientRect();
      const overlap = Math.min(rect.right, bounds.right) - Math.max(rect.left, bounds.left);
      return overlap >= rect.width * .6 ? [index + 1] : [];
    });
    if (shown.length) setVisible({ first: shown[0], last: shown[shown.length - 1] });
  }

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    updateControls();
    const observer = new ResizeObserver(updateControls);
    observer.observe(element);
    return () => observer.disconnect();
  }, [products.length]);

  // Start auto-advancing only for visitors who have not asked for reduced motion.
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    });
    const element = track.current;
    const onVisibility = () => setHeld((value) => ({ ...value, hidden: document.hidden }));
    document.addEventListener("visibilitychange", onVisibility);
    const observer = element ? new IntersectionObserver(([entry]) => setHeld((value) => ({ ...value, offscreen: !entry.isIntersecting })), { threshold: .35 }) : undefined;
    if (element) observer?.observe(element);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisibility);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (paused || !scrollable) return;
    const timer = window.setInterval(() => {
      const element = track.current;
      if (!element || Date.now() - lastInteraction.current < 8000) return;
      const card = element.firstElementChild as HTMLElement | null;
      const step = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(element).columnGap || "0") : element.clientWidth * .82;
      const atEnd = element.scrollLeft + element.clientWidth >= element.scrollWidth - 4;
      element.scrollTo({ left: atEnd ? 0 : element.scrollLeft + step, behavior: "smooth" });
      setTick((value) => value + 1);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [paused, scrollable]);

  function move(direction: -1 | 1) {
    const element = track.current;
    if (!element) return;
    lastInteraction.current = Date.now();
    element.scrollBy({ left: direction * element.clientWidth * .82, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "ArrowRight") { event.preventDefault(); move(1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); move(-1); }
  }

  const position = visible.first === visible.last ? `${visible.first}` : `${visible.first}–${visible.last}`;

  return <div
    className={`product-carousel${paused ? " is-paused" : ""}`}
    onMouseEnter={() => setHeld((value) => ({ ...value, hover: true }))}
    onMouseLeave={() => setHeld((value) => ({ ...value, hover: false }))}
    onFocus={() => setHeld((value) => ({ ...value, focus: true }))}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHeld((value) => ({ ...value, focus: false })); }}
    onPointerDown={() => { lastInteraction.current = Date.now(); }}
    onWheel={(event) => { if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) lastInteraction.current = Date.now(); }}
  >
    <div className="product-carousel-controls">
      <span aria-live={playing ? "off" : "polite"}>{scrollable ? (am ? `${position} ከ ${products.length} ምርቶች` : `${position} of ${products.length} products`) : (am ? `${products.length} ምርቶች` : `${products.length} products`)}</span>
      {scrollable && <div><button type="button" className="product-carousel-play" aria-label={playing ? (am ? "ራስ-ሰር ማሸብለልን አቁም" : "Pause automatic scrolling") : (am ? "ራስ-ሰር ማሸብለልን ጀምር" : "Play automatic scrolling")} aria-pressed={!playing} onClick={() => setPlaying((value) => !value)}>{playing ? <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="2.5" y="2" width="3" height="10" rx="1" fill="currentColor" /><rect x="8.5" y="2" width="3" height="10" rx="1" fill="currentColor" /></svg> : <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M4 2.2v9.6a.6.6 0 0 0 .9.5l7.6-4.8a.6.6 0 0 0 0-1L4.9 1.7a.6.6 0 0 0-.9.5Z" fill="currentColor" /></svg>}</button><button type="button" aria-label={am ? "ወደ ኋላ ምርቶች" : "Previous products"} onClick={() => move(-1)} disabled={!canBack}>←</button><button type="button" aria-label={am ? "ወደፊት ምርቶች" : "Next products"} onClick={() => move(1)} disabled={!canForward}>→</button></div>}
    </div>
    {scrollable && playing && <div className="product-carousel-progress" aria-hidden="true"><span key={tick} style={{ animationDuration: `${AUTO_ADVANCE_MS}ms` }} /></div>}
    <div className={`product-carousel-track${canBack ? " fade-start" : ""}${canForward ? " fade-end" : ""}`} ref={track} onScroll={updateControls} onKeyDown={onKeyDown} tabIndex={scrollable ? 0 : -1} role="region" aria-roledescription={am ? "ካሩሰል" : "carousel"} aria-label={am ? "የሾሊት ምርቶች" : "Sholit products"}>
      {products.map((product) => <article className="product-showcase-card" key={product.slug}>
        <Link className="product-showcase-art" href={product.detailPath} style={product.background && /^#[0-9a-fA-F]{6}$/.test(product.background) ? { background: product.background } : undefined} aria-label={`${product.name} ${am ? "ዝርዝር" : "overview"}`}>
          {product.shareImage && <img className="product-showcase-image" src={product.shareImage} alt="" loading="lazy" />}
          <span className="product-showcase-shade" aria-hidden="true" />
          {!product.shareImage && <span className="product-icon-frame">{product.icon ? <img className="product-icon" src={product.icon} alt="" /> : <span className="product-monogram">{product.name.slice(0, 1)}</span>}</span>}
          <span className={`product-state product-status-${product.statusKey}`}>{product.status}</span>
        </Link>
        <div className="product-showcase-card-content">
          {product.category && <p className="customer-category">{product.category}</p>}
          <h3><Link href={product.detailPath}>{product.name}</Link></h3>
          <ClampedText text={product.description} locale={locale} />
          <div className="product-showcase-card-actions">
            {product.actionPath && <Link className="button" href={product.actionPath} target={product.external ? "_blank" : undefined} rel={product.external ? "noopener noreferrer" : undefined}>{product.actionLabel}{product.external && <span aria-hidden="true"> ↗</span>}{product.external && <span className="visually-hidden"> (opens in a new tab)</span>}</Link>}
            {!product.actionPath && <Link className="product-overview-link" href={product.detailPath}>{am ? "የምርት መግለጫ" : "Product overview"} <span aria-hidden="true">→</span></Link>}
            {product.shareAllowed && <ShareProductButton name={product.name} description={product.description} path={product.sharePath} locale={locale} />}
          </div>
        </div>
      </article>)}
    </div>
  </div>;
}
