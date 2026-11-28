"use client";

import { useEffect, useRef, useState } from "react";

export function InquiryReceipt({ title, reference, locale = "en" }: { title: string; reference: string; locale?: "en" | "am" }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [feedback, setFeedback] = useState("");

  useEffect(() => { heading.current?.focus(); }, []);

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(reference);
      setFeedback(locale === "am" ? "የማጣቀሻ ቁጥሩ ተቀድቷል።" : "Reference copied.");
    } catch {
      setFeedback(locale === "am" ? "ቁጥሩን መርጠው በእጅ ይቅዱት።" : "Select the reference to copy it manually.");
    }
  }

  return (
    <section className="public-panel inquiry-receipt" lang={locale}>
      <h3 ref={heading} tabIndex={-1}>{title}</h3>
      <p>{locale === "am" ? "ለክትትል ይህን የማጣቀሻ ቁጥር ያስቀምጡ።" : "Keep this reference if you need to follow up."}</p>
      <p>{locale === "am" ? "የማጣቀሻ ቁጥር፦" : "Reference:"} <strong>{reference}</strong></p>
      <button className="button button-secondary" type="button" onClick={copyReference}>{locale === "am" ? "ቁጥሩን ቅዳ" : "Copy reference"}</button>
      <p role="status">{feedback}</p>
    </section>
  );
}
