"use server";

import { apiRequest } from "../content-api";

export type AssistantReply = { answer: string; links: string[] };

export async function askAssistant(_previous: AssistantReply, form: FormData): Promise<AssistantReply> {
  const raw = form.get("message");
  const language = form.get("language") === "am" ? "am" : "en";
  const unavailable = language === "am" ? "እባክዎ ለእርዳታ ከሾሊት ጋር ይገናኙ።" : "The assistant is unavailable. Please contact Sholit for help.";
  if (typeof raw !== "string" || raw.trim().length < 3 || raw.length > 500) {
    return { answer: language === "am" ? "እባክዎ ጥያቄዎን ያስገቡ።" : "Enter a question between 3 and 500 characters.", links: [] };
  }
  const response = await apiRequest("/api/v1/ai/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: raw, language }),
  }, 10000);
  if (response?.ok) return await response.json() as AssistantReply;
  return { answer: unavailable, links: ["/contact"] };
}
