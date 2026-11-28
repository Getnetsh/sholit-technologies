"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import type { FormEvent } from "react";
import { submitInquiry } from "./submit-inquiry";

const projectSteps = ["Your details", "Project type", "Requirements", "Budget and timeline", "Review"];
const reviewFields = [
  ["name", "Full name"], ["email", "Email"], ["company", "Company"], ["telephone", "Phone number"], ["project_type", "Project type"],
  ["requirements", "Requirements"], ["budget", "Budget"], ["timeline", "Timeline"],
];

export function InquiryForm({ kind, initialProjectType }: { kind: "contact" | "project"; initialProjectType?: string }) {
  const [result, action, pending] = useActionState(submitInquiry.bind(null, kind), { success: false, message: "" });
  const [step, setStep] = useState(0);
  const [review, setReview] = useState<FormData | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const stepHeading = useRef<HTMLParagraphElement>(null);
  const isProject = kind === "project";
  const last = projectSteps.length - 1;

  function move(next: number) {
    const form = formRef.current;
    if (!form) return;
    if (next > step) {
      const fields = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        `[data-step="${step}"] input, [data-step="${step}"] textarea`,
      );
      for (const field of fields) {
        if (!field.reportValidity()) return;
      }
      if (next === last) setReview(new FormData(form));
    }
    setStep(next);
    stepHeading.current?.focus();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (isProject && step < last) {
      move(step + 1);
      return;
    }
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }

  if (result.success) return <p className="page-details" role="status">{result.message}</p>;

  return (
    <form className="inquiry-form" ref={formRef} action={action} onSubmit={handleSubmit}>
      {isProject && <>
        <ol className="project-progress" aria-label="Project request progress">
          {projectSteps.map((title, index) => (
            <li key={title} aria-current={step === index ? "step" : undefined}>
              <span aria-hidden="true">{index + 1}</span>{title}
            </li>
          ))}
        </ol>
        <p ref={stepHeading} tabIndex={-1} aria-live="polite" className="project-stage">{projectSteps[step]}</p>
      </>}
      <div className="form-group" data-step={0} hidden={isProject && step !== 0}>
        <label>Full name<input name="name" autoComplete="name" required maxLength={160} /></label>
        <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <label>Company name <span>(optional)</span><input name="company" autoComplete="organization" maxLength={160} /></label>
        {isProject && <label>Phone number <span>(optional)</span><input name="telephone" type="tel" autoComplete="tel" maxLength={160} /></label>}
      </div>
      {!isProject ? (
        <>
          <label>Telephone <span>(optional)</span><input name="telephone" type="tel" autoComplete="tel" maxLength={160} /></label>
          <label>Service of interest <span>(optional)</span><input name="service" maxLength={160} /></label>
          <label>Subject<input name="subject" required maxLength={160} /></label>
          <label>Message<textarea name="message" required minLength={10} maxLength={5000} rows={6} /></label>
        </>
      ) : (
        <>
          <div className="form-group" data-step={1} hidden={step !== 1}>
            <label>Project type<input name="project_type" defaultValue={initialProjectType} required maxLength={160} /></label>
          </div>
          <div className="form-group" data-step={2} hidden={step !== 2}>
            <label>Project requirements<textarea name="requirements" required minLength={10} maxLength={5000} rows={6} /></label>
          </div>
          <div className="form-group" data-step={3} hidden={step !== 3}>
            <label>Estimated budget <span>(optional)</span><input name="budget" maxLength={160} /></label>
            <label>Target timeline <span>(optional)</span><input name="timeline" maxLength={160} /></label>
          </div>
          {step === last && review && (
            <dl className="form-review">
              {reviewFields.map(([key, label]) => {
                const value = review.get(key);
                return typeof value === "string" && value.trim()
                  ? <div key={key}><dt>{label}</dt><dd>{value}</dd></div>
                  : null;
              })}
            </dl>
          )}
        </>
      )}
      {(!isProject || step === last) && <label className="consent"><input name="consent" type="checkbox" required />I agree that Sholit can store these details and use them to respond to my inquiry.</label>}
      <div className="form-actions">
        {isProject && step > 0 && <button className="button button-secondary" type="button" disabled={pending} onClick={() => move(step - 1)}>Back</button>}
        {isProject && step < last
          ? <button className="button" type="button" onClick={() => move(step + 1)}>Next: {projectSteps[step + 1]}</button>
          : <button className="button" type="submit" disabled={pending}>{pending ? "Sending…" : "Send inquiry"}</button>}
      </div>
      {result.message && <p role="alert">{result.message}</p>}
    </form>
  );
}
