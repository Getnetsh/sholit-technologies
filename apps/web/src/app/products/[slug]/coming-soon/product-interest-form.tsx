"use client";

import { startTransition, useActionState } from "react";
import { InquiryReceipt } from "../../../inquiry-receipt";
import { submitInquiry } from "../../../[section]/submit-inquiry";

export function ProductInterestForm({ productName }: { productName: string }) {
  const [result, action, pending] = useActionState(submitInquiry.bind(null, "contact"), { success: false, message: "" });

  if (result.success) return <InquiryReceipt title="You’re on the list" reference={result.reference} />;

  return <form className="product-interest-form" action={action} onSubmit={(event) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }}>
    <input type="hidden" name="service" value={productName} />
    <input type="hidden" name="subject" value="Product update request" />
    <label>Your name<input name="name" autoComplete="name" required maxLength={160} placeholder="Your name" /></label>
    <label>Email for updates<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></label>
    <label>Your message<textarea name="message" required minLength={10} maxLength={1000} rows={3} defaultValue={`Please let me know when ${productName} is ready.`} /></label>
    <label className="product-interest-consent"><input name="consent" type="checkbox" required />Sholit may use these details to reply about this product.</label>
    <button className="button" type="submit" disabled={pending}>{pending ? "Sending…" : "Request an update"}<span aria-hidden="true"> →</span></button>
    {result.message && <p className="product-interest-error" role="alert">{result.message}</p>}
  </form>;
}
