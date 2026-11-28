"use client";

import { useState } from "react";

export function ShareProductButton({ name, description, path, locale = "en" }: { name: string; description: string; path: string; locale?: "en" | "am" }) {
  const [status, setStatus] = useState("");
  const copy = locale === "am"
    ? { ready: "ለማጋራት ዝግጁ ነው", copied: "አገናኙ ተቀድቷል", unavailable: "በዚህ አሳሽ ማጋራት አይቻልም።", share: "አጋራ" }
    : { ready: "Ready to share", copied: "Link copied", unavailable: "Sharing isn’t available in this browser.", share: "Share" };

  async function share() {
    const url = new URL(path, window.location.origin).toString();
    if (navigator.share) {
      try {
        await navigator.share({ title: name, text: description, url });
        setStatus(copy.ready);
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus(copy.copied);
    } catch {
      setStatus(copy.unavailable);
    }
  }

  return <span className="product-share-wrap">
    <button className="product-share-button" type="button" onClick={share} aria-label={`${copy.share} ${name}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4m-6.6 7 6.6 4.4"/></svg>
      <span>{copy.share}</span>
    </button>
    {status && <span className="product-share-status" role="status" aria-live="polite">{status}</span>}
  </span>;
}
