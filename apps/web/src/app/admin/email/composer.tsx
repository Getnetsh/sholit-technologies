"use client";

import { useEffect, useRef, useState } from "react";
import { previewEmail, sendDraft, type EmailDraft } from "./actions";

const EMPTY: EmailDraft = {
  template: "announcement", subject: "", preheader: "", headline: "", body: "", cta_label: "", cta_url: "",
};

export function Composer({ configured, canSend }: { configured: boolean; canSend: boolean }) {
  const [draft, setDraft] = useState(EMPTY);
  const [preview, setPreview] = useState<{ subject: string; html: string } | { error: string } | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { previewEmail(draft).then(setPreview).catch(() => setPreview({ error: "Preview unavailable." })); }, 450);
    return () => window.clearTimeout(timer.current);
  }, [draft]);

  const field = (name: keyof EmailDraft) => ({
    name, value: draft[name],
    onChange: (event: { target: { value: string } }) => setDraft((value) => ({ ...value, [name]: event.target.value })),
  });

  return <div className="email-composer">
    <form action={sendDraft} className="email-compose-form">
      <label>Type of email<select {...field("template")}>
        <option value="announcement">Announcement: product news, updates, maintenance</option>
        <option value="marketing">Newsletter / marketing: includes an unsubscribe link</option>
      </select></label>
      <label>Subject line<input {...field("subject")} maxLength={150} placeholder="Leave empty to use the headline" /></label>
      <small>Keep it under about 60 characters, specific, and honest. Avoid ALL CAPS, “FREE!!!”, and lots of emoji; they push mail into junk.</small>
      <label>Preview text (shown after the subject in the inbox)<input {...field("preheader")} maxLength={150} placeholder="One sentence that adds to the subject" /></label>
      <label>Headline<input {...field("headline")} maxLength={150} required placeholder="Dagu now supports group video calls" /></label>
      <label>Message<textarea {...field("body")} rows={8} maxLength={4000} required placeholder={"Write a short, friendly message.\n\nLeave an empty line between paragraphs."} /></label>
      <div className="email-two-columns">
        <label>Button text (optional)<input {...field("cta_label")} maxLength={60} placeholder="See what’s new" /></label>
        <label>Button link<input {...field("cta_url")} maxLength={500} placeholder="/products/dagu or https://…" /></label>
      </div>
      <fieldset>
        <legend>Recipients</legend>
        <label className="consent"><input type="checkbox" name="all_staff" />All active staff accounts</label>
        <label>Other addresses (comma or one per line, up to 200)<textarea name="recipients" rows={3} placeholder="customer@example.com" /></label>
        <small>Only email people who agreed to hear from Sholit. Each person gets their own copy; nobody sees the other addresses.</small>
      </fieldset>
      {!configured && <p role="status" className="email-warning">Sending is switched off until email is set up on the server (see the steps above). You can still write and preview.</p>}
      <div className="email-actions">
        <button className="button button-secondary" type="submit" name="intent" value="test" disabled={!configured || !canSend}>Send me a test</button>
        <label className="consent"><input type="checkbox" name="confirm" />I checked the test email and want to send this now</label>
        <button className="button" type="submit" name="intent" value="send" disabled={!configured || !canSend}>Send to recipients</button>
      </div>
    </form>
    <div className="email-preview-pane" aria-live="polite">
      <p className="email-preview-subject"><span>Subject</span>{preview && "subject" in preview ? preview.subject : "…"}</p>
      {preview && "html" in preview
        ? <iframe title="Email preview" sandbox="" srcDoc={preview.html} className="email-preview-frame" />
        : <p role="alert">{preview && "error" in preview ? preview.error : "Loading preview…"}</p>}
    </div>
  </div>;
}
