"use client";

import { startTransition, useActionState } from "react";
import { applyForJob } from "./apply";
import { formStrings, type Locale } from "../../form-strings";

export function ApplicationForm({ slug, locale = "en" }: { slug: string; locale?: Locale }) {
  const t = formStrings(locale);
  const [state, action, pending] = useActionState(applyForJob.bind(null, slug, locale), { success: false, message: "" });
  if (state.success) return <p role="status" lang={locale}>{state.message}</p>;

  return (
    <form className="inquiry-form" action={action} lang={locale} onSubmit={(event) => {
      event.preventDefault();
      if (pending) return;
      const form = new FormData(event.currentTarget);
      startTransition(() => action(form));
    }}>
      <h2>{t.applyTitle}</h2>
      <label>{t.nameShort}<input name="name" autoComplete="name" maxLength={160} required /></label>
      <label>{t.emailShort}<input name="email" autoComplete="email" type="email" maxLength={254} required /></label>
      <label>{t.coverLetter}<textarea name="cover_letter" minLength={10} maxLength={5000} rows={6} required /></label>
      <label>{t.resume} <span>{t.resumeHint}</span><input name="cv" type="file" accept=".pdf,application/pdf" required /></label>
      <label className="consent"><input name="consent" type="checkbox" required />{t.applicationConsent}</label>
      <button className="button" type="submit" disabled={pending}>{pending ? t.sending : t.submitApplication}</button>
      {state.message && <p role="alert">{state.message}</p>}
    </form>
  );
}
