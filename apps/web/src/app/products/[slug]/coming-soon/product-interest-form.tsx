"use client";

import { startTransition, useActionState } from "react";
import { InquiryReceipt } from "../../../inquiry-receipt";
import { submitInquiry } from "../../../[section]/submit-inquiry";

export function ProductInterestForm({ productName, locale = "en" }: { productName: string; locale?: "en" | "am" }) {
  const [result, action, pending] = useActionState(submitInquiry.bind(null, "contact", "en"), { success: false, message: "" });
  const am = locale === "am";
  const message = am && result.message ? result.message.includes("received") ? "ጥያቄዎ ደርሶናል።" : result.message.includes("required") ? "አስፈላጊ መረጃዎችን ያረጋግጡ፣ ትክክለኛ ኢሜይል ያስገቡ እና ፈቃድዎን ያረጋግጡ።" : result.message.includes("Too many") ? "ብዙ ጥያቄዎች ተልከዋል። አንድ ደቂቃ ጠብቀው እንደገና ይሞክሩ።" : result.message.includes("confirm") ? "ግንኙነትዎን ያረጋግጡና እንደገና ይሞክሩ።" : "የጥያቄ አገልግሎቱ ለጊዜው አይገኝም። ቆይተው ይሞክሩ።" : result.message;

  if (result.success) return <InquiryReceipt title={am ? "ዝማኔ ሲኖር እናሳውቅዎታለን" : "You’re on the list"} reference={result.reference} locale={locale} />;

  return <form className="product-interest-form" action={action} lang={locale} onSubmit={(event) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }}>
    <input type="hidden" name="service" value={productName} />
    <input type="hidden" name="subject" value="Product update request" />
    <label>{am ? "ሙሉ ስም" : "Your name"}<input name="name" autoComplete="name" required maxLength={160} placeholder={am ? "ስምዎ" : "Your name"} /></label>
    <label>{am ? "ዝማኔ የሚላክበት ኢሜይል" : "Email for updates"}<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></label>
    <label>{am ? "መልዕክትዎ" : "Your message"}<textarea name="message" required minLength={10} maxLength={1000} rows={3} defaultValue={am ? `${productName} ሲዘጋጅ እባክዎ ያሳውቁኝ።` : `Please let me know when ${productName} is ready.`} /></label>
    <label className="product-interest-consent"><input name="consent" type="checkbox" required />{am ? "ሾሊት ስለዚህ ምርት ለመመለስ ይህን መረጃ እንዲጠቀም እስማማለሁ።" : "Sholit may use these details to reply about this product."}</label>
    <button className="button" type="submit" disabled={pending}>{pending ? (am ? "በመላክ ላይ…" : "Sending…") : (am ? "ዝማኔ ይጠይቁ" : "Request an update")}<span aria-hidden="true"> →</span></button>
    {message && <p className="product-interest-error" role="alert">{message}</p>}
  </form>;
}
