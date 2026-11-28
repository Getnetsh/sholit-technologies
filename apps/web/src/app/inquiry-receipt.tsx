"use client";

import { useEffect, useRef, useState } from "react";

export function InquiryReceipt({ title, reference }: { title: string; reference: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [feedback, setFeedback] = useState("");

  useEffect(() => { heading.current?.focus(); }, []);

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(reference);
      setFeedback("Reference copied.");
    } catch {
      setFeedback("Select the reference to copy it manually.");
    }
  }

  return (
    <section className="public-panel inquiry-receipt">
      <h3 ref={heading} tabIndex={-1}>{title}</h3>
      <p>Keep this reference if you need to follow up.</p>
      <p>Reference: <strong>{reference}</strong></p>
      <button className="button button-secondary" type="button" onClick={copyReference}>Copy reference</button>
      <p role="status">{feedback}</p>
    </section>
  );
}
