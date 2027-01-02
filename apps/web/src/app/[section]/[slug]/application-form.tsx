"use client";

import { startTransition, useActionState, useId, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { applyForJob } from "./apply";
import { formStrings, type Locale } from "../../form-strings";

const NAME_MIN = 1;
const NAME_MAX = 160;
const COVER_LETTER_MIN = 10;
const COVER_LETTER_MAX = 5000;
const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSION_RE = /\.(pdf|docx?)$/i;
const ALLOWED_MIME_TYPES = new Set([
  "",
  "application/octet-stream",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fileExtensionLabel(filename: string): string {
  const match = filename.match(/\.([a-z0-9]+)$/i);
  return match ? match[1].toUpperCase() : "DOC";
}

export function ApplicationForm({ slug, locale = "en" }: { slug: string; locale?: Locale }) {
  const t = formStrings(locale);
  const uid = useId();
  const [state, action, pending] = useActionState(applyForJob.bind(null, slug, locale), {
    success: false,
    message: "",
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [coverLetter, setCoverLetter] = useState("");
  const [coverTouched, setCoverTouched] = useState(false);
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: number; ext: string } | null>(null);
  const [fileError, setFileError] = useState("");
  const [submitAttempted, setSubmitAttempted] = useState(false);

  if (state.success) {
    return (
      <div className="job-form-status-card" role="status" lang={locale}>
        <div className="job-form-status-heading">
          <span className="job-form-status-check" aria-hidden="true">✓</span>
          <h3>{t.applicationSubmittedTitle}</h3>
        </div>
        <p className="job-form-status-message">{state.message}</p>
        {state.referenceCode && (
          <div className="job-form-reference-box">
            <span>{t.applicationReferenceLabel}</span>
            <code>{state.referenceCode}</code>
            <small>{t.applicationReferenceKeep}</small>
          </div>
        )}
      </div>
    );
  }

  const trimmedNameLength = name.trim().length;
  const nameInvalid = (nameTouched || submitAttempted) && trimmedNameLength < NAME_MIN;

  const trimmedCoverLength = coverLetter.trim().length;
  const coverRemaining = Math.max(0, COVER_LETTER_MIN - trimmedCoverLength);
  const coverMeetsMin = trimmedCoverLength >= COVER_LETTER_MIN;
  const coverInvalid = (coverTouched || submitAttempted) && !coverMeetsMin;

  function validateFileSelection(file: File | null): string {
    if (!file) {
      return t.resumeRequired;
    }
    if (!ALLOWED_EXTENSION_RE.test(file.name) || !ALLOWED_MIME_TYPES.has(file.type)) {
      return t.resumeUnsupported;
    }
    if (file.size === 0) {
      return t.resumeEmpty;
    }
    if (file.size > MAX_RESUME_BYTES) {
      return t.resumeTooLarge;
    }
    return "";
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      setFileError("");
      return;
    }
    const validationError = validateFileSelection(file);
    if (validationError) {
      setFileError(validationError);
      setSelectedFile(null);
      event.currentTarget.value = "";
      return;
    }
    setFileError("");
    setSelectedFile({
      name: file.name,
      size: file.size,
      ext: fileExtensionLabel(file.name),
    });
  }

  function clearSelectedFile() {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setSelectedFile(null);
    setFileError("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    setSubmitAttempted(true);
    setNameTouched(true);
    setCoverTouched(true);

    const file = fileInputRef.current?.files?.[0] ?? null;
    const currentFileError = validateFileSelection(file);
    if (currentFileError) {
      setFileError(currentFileError);
      return;
    }
    if (trimmedNameLength < NAME_MIN || !coverMeetsMin) {
      return;
    }

    const form = new FormData(event.currentTarget);
    startTransition(() => action(form));
  }

  const nameId = `${uid}-name`;
  const nameHintId = `${uid}-name-hint`;
  const emailId = `${uid}-email`;
  const emailHintId = `${uid}-email-hint`;
  const coverId = `${uid}-cover`;
  const coverMinId = `${uid}-cover-min`;
  const coverCountId = `${uid}-cover-count`;
  const cvId = `${uid}-cv`;
  const cvErrorId = `${uid}-cv-error`;
  const consentId = `${uid}-consent`;

  return (
    <form className="job-application-form" action={action} lang={locale} onSubmit={handleSubmit}>
      <div className="job-form-contact">
        <div className="job-field">
          <label className="job-field-label" htmlFor={nameId}>
            {t.nameShort} <em aria-hidden="true">*</em>
          </label>
          <input
            id={nameId}
            className="job-input"
            name="name"
            autoComplete="name"
            placeholder={t.fullNamePlaceholder}
            minLength={NAME_MIN}
            maxLength={NAME_MAX}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => setNameTouched(true)}
            aria-invalid={nameInvalid || undefined}
            aria-describedby={nameHintId}
          />
          <span
            id={nameHintId}
            className={`job-field-meta${nameInvalid ? " is-error" : ""}`}
            role={nameInvalid ? "alert" : undefined}
          >
            {nameInvalid ? t.errSpaces : t.nameRequiredHint}
          </span>
        </div>

        <div className="job-field">
          <label className="job-field-label" htmlFor={emailId}>
            {t.emailShort} <em aria-hidden="true">*</em>
          </label>
          <input
            id={emailId}
            className="job-input"
            name="email"
            autoComplete="email"
            type="email"
            placeholder={t.emailPlaceholder}
            maxLength={254}
            required
            aria-describedby={emailHintId}
          />
          <span id={emailHintId} className="job-field-meta">
            {t.emailReceiptHint}
          </span>
        </div>
      </div>

      <div className="job-field">
        <label className="job-field-label" htmlFor={coverId}>
          {t.coverLetter} <em aria-hidden="true">*</em>
        </label>
        <textarea
          id={coverId}
          className="job-textarea"
          name="cover_letter"
          placeholder={t.coverLetterPlaceholder}
          minLength={COVER_LETTER_MIN}
          maxLength={COVER_LETTER_MAX}
          rows={5}
          required
          value={coverLetter}
          onChange={(event) => setCoverLetter(event.target.value)}
          onBlur={() => setCoverTouched(true)}
          aria-invalid={coverInvalid || undefined}
          aria-describedby={`${coverMinId} ${coverCountId}`}
        />
        <div className="job-field-meta-row">
          <span
            id={coverMinId}
            className={`job-field-meta${coverInvalid ? " is-error" : coverMeetsMin ? " is-valid" : ""}`}
            role={coverInvalid ? "alert" : undefined}
          >
            {coverInvalid
              ? t.errMinimum(COVER_LETTER_MIN)
              : coverMeetsMin
                ? `✓ ${t.coverLetterReady}`
                : `${t.coverLetterMinimum} (${t.coverLetterMoreNeeded(coverRemaining)})`}
          </span>
          <span id={coverCountId} className="job-field-counter">
            {trimmedCoverLength.toLocaleString()} / {COVER_LETTER_MAX.toLocaleString()}
          </span>
        </div>
      </div>

      <div className="job-field">
        <div className={`job-resume-field${fileError ? " is-invalid" : selectedFile ? " is-valid" : ""}`}>
          <div className="job-resume-header">
            <label className="job-field-label" htmlFor={cvId}>
              {t.resume} <em aria-hidden="true">*</em>
            </label>
            <span className="job-resume-format-pill">{t.resumeHint}</span>
          </div>
          <input
            ref={fileInputRef}
            id={cvId}
            className="job-file-input"
            name="cv"
            type="file"
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            required
            onChange={handleFileChange}
            aria-invalid={Boolean(fileError) || undefined}
            aria-describedby={fileError ? cvErrorId : undefined}
          />
          {selectedFile && !fileError && (
            <div className="job-resume-selected" role="status">
              <span className="job-resume-badge">{selectedFile.ext}</span>
              <span className="job-resume-name">{selectedFile.name}</span>
              <span className="job-resume-size">{formatFileSize(selectedFile.size)}</span>
              <button type="button" className="job-resume-remove" onClick={clearSelectedFile}>
                {t.removeFile}
              </button>
            </div>
          )}
          {fileError && (
            <p id={cvErrorId} className="job-field-meta is-error job-resume-error-msg" role="alert">
              {fileError}
            </p>
          )}
        </div>
      </div>

      <label className="job-form-consent" htmlFor={consentId}>
        <input id={consentId} name="consent" type="checkbox" required />
        <span>{t.applicationConsent}</span>
      </label>

      {state.message && (
        <p className="job-form-error" role="alert">
          {state.message}
        </p>
      )}

      <div className="job-form-actions">
        <button className="job-submit-button" type="submit" disabled={pending || Boolean(fileError)}>
          {pending ? t.sending : t.submitApplication}
        </button>
      </div>
    </form>
  );
}
