"use client";

import { InquiryReceipt } from "../inquiry-receipt";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { submitInquiry } from "./submit-inquiry";

const projectSteps = ["Your details", "Project type", "Requirements", "Budget and timeline", "Review"];
const reviewGroups = [
  [["name", "Full name"], ["email", "Email"], ["company", "Company"], ["telephone", "Phone number"]],
  [["project_type", "Project type"]],
  [["requirements", "Requirements"]],
  [["budget", "Budget"], ["timeline", "Timeline"]],
];

export function InquiryForm({ kind, initialProjectType }: { kind: "contact" | "project"; initialProjectType?: string }) {
  const [result, action, pending] = useActionState(submitInquiry.bind(null, kind), { success: false, message: "" });
  const [step, setStep] = useState(0);
  const [editing, setEditing] = useState(false);
  const [review, setReview] = useState<FormData | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const stepHeading = useRef<HTMLParagraphElement>(null);
  const isProject = kind === "project";
  const last = projectSteps.length - 1;

  useEffect(() => {
    if (step !== 0 || editing) stepHeading.current?.focus();
  }, [step, editing]);

  function move(next: number) {
    const form = formRef.current;
    if (!form) return;
    if (next > step) {
      const fields = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        `[data-step="${step}"] input, [data-step="${step}"] textarea`,
      );
      for (const field of fields) {
        const value = field.value.trim();
        const minimum = field.minLength;
        let error = "";
        if (field.required && field.value && !value) {
          error = "Enter a value other than spaces.";
        } else if (value && minimum > 0 && Array.from(value).length < minimum) {
          error = `Enter at least ${minimum} characters, excluding leading and trailing spaces.`;
        }
        field.setCustomValidity(error);
        if (!field.reportValidity()) return;
      }
      if (next === last) {
        setReview(new FormData(form));
        setEditing(false);
      }
    }
    setStep(next);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (isProject && step < last) {
      move(editing ? last : step + 1);
      return;
    }
    if (!event.currentTarget.reportValidity()) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }

  if (result.success) return <InquiryReceipt title="Inquiry sent" reference={result.reference} />;

  return (
    <form className="inquiry-form" ref={formRef} action={action} noValidate={isProject} onSubmit={handleSubmit}
      onInput={(event) => {
        const field = event.target;
        if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
          field.setCustomValidity("");
        }
      }}>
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
            <label>Project requirements<textarea name="requirements" aria-describedby="requirements-help" required minLength={10} maxLength={5000} rows={6} /></label>
            <p id="requirements-help">Describe the problem, who it affects, and what a successful result would look like. Use at least 10 characters.</p>
          </div>
          <div className="form-group" data-step={3} hidden={step !== 3}>
            <label>Estimated budget <span>(optional)</span><input name="budget" maxLength={160} /></label>
            <label>Target timeline <span>(optional)</span><input name="timeline" maxLength={160} /></label>
          </div>
          {step === last && review && (
            <div className="project-review">
              {reviewGroups.map((fields, index) => {
                const answers = fields.flatMap(([key, label]) => {
                  const value = review.get(key);
                  return typeof value === "string" && value.trim() ? [{ key, label, value: value.trim() }] : [];
                });
                return (
                  <section className="project-review-group" key={projectSteps[index]}>
                    <header>
                      <h3>{projectSteps[index]}</h3>
                      <button className="button button-secondary" type="button" disabled={pending}
                        aria-label={"Edit " + projectSteps[index].toLowerCase()}
                        onClick={() => {
                          setEditing(true);
                          move(index);
                        }}>Edit</button>
                    </header>
                    {answers.length ? (
                      <dl className="form-review">
                        {answers.map(({ key, label, value }) => <div key={key}><dt>{label}</dt><dd>{value}</dd></div>)}
                      </dl>
                    ) : <p>No details provided.</p>}
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
      {(!isProject || step === last) && <label className="consent"><input name="consent" type="checkbox" required />I agree that Sholit can store these details and use them to respond to my inquiry.</label>}
      <div className="form-actions">
        {isProject && step > 0 && !editing && <button className="button button-secondary" type="button" disabled={pending} onClick={() => move(step - 1)}>Back</button>}
        {isProject && step < last
          ? <button className="button" type="submit">{editing ? "Return to review" : "Next: " + projectSteps[step + 1]}</button>
          : <button className="button" type="submit" disabled={pending}>{pending ? "Sending…" : isProject ? "Send project inquiry" : "Send inquiry"}</button>}
      </div>
      {result.message && <p role="alert">{result.message}</p>}
    </form>
  );
}
