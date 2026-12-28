"use server";

import { cookies } from "next/headers";
import { apiRequest } from "../content-api";
import { errorReason } from "./admin-uploads";

export type InquiryReplyState =
  | { status: "success"; recipient: string }
  | { status: "error"; message: string }
  | null;

export async function sendInquiryReply(
  _previous: InquiryReplyState,
  form: FormData,
): Promise<InquiryReplyState> {
  const reference = form.get("reference");
  const subject = String(form.get("subject") ?? "").trim();
  const message = String(form.get("message") ?? "").trim();

  if (
    typeof reference !== "string"
    || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(reference)
    || !subject
    || subject.length > 150
    || /[\r\n]/.test(subject)
    || !message
    || message.length > 5000
  ) {
    return { status: "error", message: "Enter a valid subject and message before sending." };
  }

  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) return { status: "error", message: "Your session expired. Sign in again to reply." };

  const response = await apiRequest(`/api/v1/admin/inquiries/${reference}/reply`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ subject, message }),
  }, 30000);

  if (!response?.ok) {
    return {
      status: "error",
      message: response ? await errorReason(response) : "The email service did not respond. Try again shortly.",
    };
  }

  const result = await response.json() as { sent_to: string };
  return { status: "success", recipient: result.sent_to };
}
