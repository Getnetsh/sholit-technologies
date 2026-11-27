"use client";

import { startTransition, useActionState } from "react";
import { applyForJob } from "./apply";

export function ApplicationForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(applyForJob.bind(null, slug), { success: false, message: "" });
  if (state.success) return <p role="status">{state.message}</p>;

  return (
    <form className="inquiry-form" action={action} onSubmit={(event) => {
      event.preventDefault();
      if (pending) return;
      const form = new FormData(event.currentTarget);
      startTransition(() => action(form));
    }}>
      <h2>Apply for this role</h2>
      <label>Full name<input name="name" autoComplete="name" maxLength={160} required /></label>
      <label>Email address<input name="email" autoComplete="email" type="email" maxLength={254} required /></label>
      <label>Cover letter<textarea name="cover_letter" minLength={10} maxLength={5000} rows={6} required /></label>
      <label>Resume <span>(PDF, up to 512 KiB)</span><input name="cv" type="file" accept=".pdf,application/pdf" required /></label>
      <label className="consent"><input name="consent" type="checkbox" required />I agree that Sholit can store and review these details for recruitment.</label>
      <button className="button" type="submit" disabled={pending}>{pending ? "Sending…" : "Submit application"}</button>
      {state.message && <p role="alert">{state.message}</p>}
    </form>
  );
}
