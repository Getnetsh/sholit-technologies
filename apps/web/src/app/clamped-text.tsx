"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

const LABELS = {
  en: { more: "Read more", less: "Show less" },
  am: { more: "ተጨማሪ ያንብቡ", less: "ያሳንሱ" },
};

/**
 * Shows at most `lines` lines with a "Read more" button when the text is longer.
 * An expanded text collapses again as soon as the visitor clicks, taps, or tabs elsewhere.
 */
export function ClampedText({ text, lines = 3, locale = "en", className }: {
  text: string; lines?: number; locale?: "en" | "am"; className?: string;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const labels = LABELS[locale];

  // Only offer "Read more" when the text really is longer than the visible lines.
  useLayoutEffect(() => {
    const element = paragraph.current;
    if (!element) return;
    const measure = () => { if (!expanded) setOverflows(element.scrollHeight - element.clientHeight > 2); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, expanded]);

  useEffect(() => {
    if (!expanded) return;
    const collapseIfOutside = (event: Event) => {
      if (wrapper.current && !wrapper.current.contains(event.target as Node)) setExpanded(false);
    };
    document.addEventListener("pointerdown", collapseIfOutside);
    document.addEventListener("focusin", collapseIfOutside);
    return () => {
      document.removeEventListener("pointerdown", collapseIfOutside);
      document.removeEventListener("focusin", collapseIfOutside);
    };
  }, [expanded]);

  return <div
    ref={wrapper}
    className={`clamped-text${expanded ? " is-expanded" : ""}`}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setExpanded(false); }}
  >
    <p ref={paragraph} className={className} style={expanded ? undefined : { WebkitLineClamp: lines, lineClamp: lines } as React.CSSProperties}>{text}</p>
    {(overflows || expanded) && <button
      type="button"
      className="clamped-text-toggle"
      aria-expanded={expanded}
      onClick={(event) => { event.preventDefault(); event.stopPropagation(); setExpanded((value) => !value); }}
    >{expanded ? labels.less : labels.more}<span aria-hidden="true">{expanded ? " ↑" : " ↓"}</span></button>}
  </div>;
}
