"use client";

import { useActionState } from "react";
import { sendInquiryReply, type InquiryReplyState } from "./inquiry-reply-actions";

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
        <p className="sholit-inquiry-reply-success" role="status">Reply sent to {state.recipient}.</p>
      )}
      {state?.status === "error" && (
        <p className="sholit-inquiry-reply-error" role="alert">{state.message}</p>
      )}
    </form>
  );
}
