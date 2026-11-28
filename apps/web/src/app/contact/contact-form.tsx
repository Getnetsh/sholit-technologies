"use client";

import { InquiryReceipt } from "../inquiry-receipt";

import { startTransition, useActionState, useState } from "react";
import { submitInquiry } from "../[section]/submit-inquiry";
import { HomeIcon } from "../home-icon";
import { services } from "../services";

const MESSAGE_LIMIT = 1000;

export function ContactForm() {
  const [result, action, pending] = useActionState(submitInquiry.bind(null, "contact"), { success: false, message: "" });
  const [length, setLength] = useState(0);

  if (result.success) return <InquiryReceipt title="Message sent" reference={result.reference} />;

  return (
    <form className="contact-form" action={action} onSubmit={(event) => {
      event.preventDefault();
      if (pending) return;
      const data = new FormData(event.currentTarget);
      startTransition(() => action(data));
    }}>
      <div className="contact-field-grid">
        <label>Full Name <em aria-hidden="true">*</em><input name="name" autoComplete="name" placeholder="Your full name" required maxLength={160} /></label>
        <label>Email Address <em aria-hidden="true">*</em><input name="email" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254} /></label>
        <label>Company / Organization<input name="company" autoComplete="organization" placeholder="Your company name" maxLength={160} /></label>
        <label>Phone Number<input name="telephone" type="tel" autoComplete="tel" placeholder="Your phone number" maxLength={160} /></label>
      </div>
      <label>Service of Interest <em aria-hidden="true">*</em>
        <select name="service" required defaultValue=""><option value="" disabled>Select a service</option>
          {services.map(({ slug, name }) => <option key={slug} value={name}>{name}</option>)}
          <option value="General inquiry">General inquiry</option>
        </select>
      </label>
      <label>Subject <em aria-hidden="true">*</em><input name="subject" placeholder="Brief subject of your message" required maxLength={160} /></label>
      <label>Message <em aria-hidden="true">*</em>
        <textarea name="message" placeholder="Tell us about your project, question, or request…" rows={4} minLength={10} maxLength={MESSAGE_LIMIT} required onChange={(event) => setLength(event.target.value.length)} aria-describedby="contact-character-count" />
        <span className="contact-counter" id="contact-character-count">{length} / {MESSAGE_LIMIT}</span>
      </label>
      <div className="contact-consent">
        <label><input name="consent" type="checkbox" required />I consent to Sholit using these details to respond to my inquiry.</label>
        <a href="#contact-privacy">How we use your details</a>
      </div>
      <button className="contact-send" type="submit" disabled={pending}><HomeIcon name="send" />{pending ? "Sending…" : "Send Message"}</button>
      {result.message && <p className="contact-error" role="alert">{result.message}</p>}
    </form>
  );
}
