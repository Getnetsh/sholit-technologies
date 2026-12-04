"use client";

import { InquiryReceipt } from "../inquiry-receipt";

import { startTransition, useActionState, useState } from "react";
import { submitInquiry } from "../[section]/submit-inquiry";
import { HomeIcon } from "../home-icon";
import { services } from "../services";
import { amharicServices } from "../am/am-content";
import { formStrings, type Locale } from "../form-strings";

const MESSAGE_LIMIT = 1000;
const amharicServiceNames = Object.fromEntries(amharicServices.map(([slug, title]) => [slug, title]));

export function ContactForm({ locale = "en" }: { locale?: Locale }) {
  const t = formStrings(locale);
  const [result, action, pending] = useActionState(submitInquiry.bind(null, "contact", locale), { success: false, message: "" });
  const [length, setLength] = useState(0);

  if (result.success) return <InquiryReceipt title={t.messageSent} reference={result.reference} locale={locale} />;

  return (
    <form className="contact-form" action={action} lang={locale} onSubmit={(event) => {
      event.preventDefault();
      if (pending) return;
      const data = new FormData(event.currentTarget);
      startTransition(() => action(data));
    }}>
      <div className="contact-field-grid">
        <label>{t.fullName} <em aria-hidden="true">*</em><input name="name" autoComplete="name" placeholder={t.fullNamePlaceholder} required maxLength={160} /></label>
        <label>{t.email} <em aria-hidden="true">*</em><input name="email" type="email" autoComplete="email" placeholder={t.emailPlaceholder} required maxLength={254} /></label>
        <label>{t.company}<input name="company" autoComplete="organization" placeholder={t.companyPlaceholder} maxLength={160} /></label>
        <label>{t.phone}<input name="telephone" type="tel" autoComplete="tel" placeholder={t.phonePlaceholder} maxLength={160} /></label>
      </div>
      <label>{t.serviceOfInterest} <em aria-hidden="true">*</em>
        <select name="service" required defaultValue=""><option value="" disabled>{t.selectService}</option>
          {/* The submitted value stays in English so staff see a consistent service name. */}
          {services.map(({ slug, name }) => <option key={slug} value={name}>{locale === "am" ? amharicServiceNames[slug] ?? name : name}</option>)}
          <option value="General inquiry">{t.generalInquiry}</option>
        </select>
      </label>
      <label>{t.subject} <em aria-hidden="true">*</em><input name="subject" placeholder={t.subjectPlaceholder} required maxLength={160} /></label>
      <label>{t.message} <em aria-hidden="true">*</em>
        <textarea name="message" placeholder={t.messagePlaceholder} rows={4} minLength={10} maxLength={MESSAGE_LIMIT} required onChange={(event) => setLength(event.target.value.length)} aria-describedby="contact-message-minimum contact-character-count" />
        <span className="contact-message-meta">
          <span className="contact-message-hint" id="contact-message-minimum">{t.messageMinimum}</span>
          <span className="contact-counter" id="contact-character-count">{length} / {MESSAGE_LIMIT}</span>
        </span>
      </label>
      <div className="contact-consent">
        <label><input name="consent" type="checkbox" required />{t.contactConsent}</label>
        <a href="#contact-privacy">{t.howWeUse}</a>
      </div>
      <button className="contact-send" type="submit" disabled={pending}><HomeIcon name="send" />{pending ? t.sending : t.sendMessage}</button>
      {result.message && <p className="contact-error" role="alert">{result.message}</p>}
    </form>
  );
}
