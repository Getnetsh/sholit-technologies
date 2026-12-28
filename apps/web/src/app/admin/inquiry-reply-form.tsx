"use client";

import { useActionState } from "react";
import { useState } from "react";
import Link from "next/link";
import {
  loadInquiryReplies,
  sendInquiryReply,
  type InquiryReplyMessage,
  type InquiryReplyState,
} from "./inquiry-reply-actions";

export function InquiryReplyForm({
  reference,
  recipient,
  subject,
}: {
  reference: string;
  recipient: string;
  subject: string;
}) {
  const [state, action, pending] = useActionState<InquiryReplyState, FormData>(sendInquiryReply, null);

  return (
    <form action={action} className="sholit-inquiry-reply">
      <h3>Reply to inquiry</h3>
      <p className="sholit-inquiry-reply-meta">
        From <strong>Sholit Technologies &lt;info@sholit.com&gt;</strong> to <strong>{recipient}</strong>
      </p>
      <input type="hidden" name="reference" value={reference} />
      <label>
        Subject
        <input name="subject" type="text" defaultValue={subject} maxLength={150} required />
      </label>
      <label>
        Message
        <textarea name="message" rows={5} maxLength={5000} required />
      </label>
      <button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send reply"}
      </button>
      {state?.status === "success" && (
        <p className="sholit-inquiry-reply-success" role="status">
          Reply sent to {state.recipient}.{state.replyTracking
            ? " Replies will appear in this inquiry."
            : <> Reply tracking is not configured yet. <Link href="/admin/email">Check Email settings</Link>.</>}
        </p>
      )}
      {state?.status === "error" && (
        <p className="sholit-inquiry-reply-error" role="alert">{state.message}</p>
      )}
    </form>
  );
}

function formatReplyDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date) + " UTC";
}

export function InquiryReplies({
  reference,
  count,
}: {
  reference: string;
  count: number;
}) {
  const [items, setItems] = useState<InquiryReplyMessage[] | null>(null);
  const [total, setTotal] = useState(count);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function refresh() {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const result = await loadInquiryReplies(reference);
      if (result.status === "error") {
        setError(result.message);
      } else {
        setItems(result.items);
        setTotal(result.total);
      }
    } catch {
      setError("Inquiry replies could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="sholit-inquiry-replies" aria-label="Visitor replies">
      <button type="button" onClick={refresh} disabled={loading}>
        {loading ? "Loading replies…" : items ? "Refresh replies" : `View replies (${total})`}
      </button>
      {error && <p className="sholit-inquiry-reply-error" role="alert">{error}</p>}
      {items && items.length === 0 && <p>No replies have arrived yet.</p>}
      {items && items.length > 0 && (
        <ol>
          {items.map((item) => (
            <li key={item.id}>
              <article>
                <header>
                  <strong>{item.from_address}</strong>
                  <time dateTime={item.received_at}>{formatReplyDate(item.received_at)}</time>
                </header>
                <h4>{item.subject}</h4>
                <pre>{item.body || "No plain-text message body was provided."}</pre>
              </article>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
