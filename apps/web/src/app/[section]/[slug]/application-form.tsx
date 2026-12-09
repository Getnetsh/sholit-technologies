"use client";

import { startTransition, useActionState } from "react";
import { applyForJob } from "./apply";
import { formStrings, type Locale } from "../../form-strings";

export function ApplicationForm({ slug, locale = "en" }: { slug: string; locale?: Locale }) {
  const t = formStrings(locale);
  const [state, action, pending] = useActionState(applyForJob.bind(null, slug, locale), { success: false, message: "" });
  if (state.success) return <p className="job-form-status" role="status" lang={locale}>{state.message}</p>;

  return (
    <form className="job-application-form" action={action} lang={locale} onSubmit={(event) => {
      event.preventDefault();
      if (pending) return;
      const form = new FormData(event.currentTarget);
      startTransition(() => action(form));
    }}>
      <div className="job-form-contact">
        <label>{t.nameShort}<input name="name" autoComplete="name" maxLength={160} required /></label>
        <label>{t.emailShort}<input name="email" autoComplete="email" type="email" maxLength={254} required /></label>
      </div>
      <label>{t.coverLetter}<textarea name="cover_letter" minLength={10} maxLength={5000} rows={4} required /></label>
      <label className="job-resume-field">
        <span className="job-resume-label">{t.resume} <small>{t.resumeHint}</small></span>
        <input name="cv" type="file" accept=".pdf,application/pdf" required />
      </label>
      <label className="job-form-consent">
        <input name="consent" type="checkbox" required />
        <span>{t.applicationConsent}</span>
      </label>
      {state.message && <p className="job-form-error" role="alert">{state.message}</p>}
      <button className="job-submit-button" type="submit" disabled={pending}>{pending ? t.sending : t.submitApplication}</button>
    </form>
  );
}
