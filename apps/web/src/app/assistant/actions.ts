"use server";

import { apiRequest } from "../content-api";

export type AssistantReply = {
  answer: string;
  links: string[];
};

const allowedLinks = new Set([
  "/services/custom-software",
  "/services/artificial-intelligence",
  "/services/cloud-devops",
  "/request-a-project",
  "/contact",
]);

function validReply(value: unknown): value is AssistantReply {

  if (
    !value
    || typeof value !== "object"
    || Array.isArray(value)
  ) {
    return false;
  }

  const item = value as Record<string, unknown>;

  return typeof item.answer === "string"
    && item.answer.trim().length > 0
    && item.answer.length <= 1500
    && Array.isArray(item.links)
    && item.links.length <= 3
    && item.links.every(link =>
      typeof link === "string"
      && allowedLinks.has(link),
    );
}

export async function askAssistant(
  _previous: AssistantReply,
  form: FormData,
): Promise<AssistantReply> {

  const raw = form.get("message");

  const language =
    form.get("language") === "am" ? "am" : "en";

  const unavailable = language === "am"
    ? "እባክዎ ለእርዳታ ከሾሊት ጋር ይገናኙ።"
    : "The assistant is unavailable. Please contact Sholit for help.";

  if (
    typeof raw !== "string"
    || raw.trim().length < 3
    || raw.trim().length > 500
  ) {

    return {
      answer: language === "am"
        ? "እባክዎ ጥያቄዎን ያስገቡ።"
        : "Enter a question between 3 and 500 characters.",
      links: [],
    };
  }

  try {

    const response = await apiRequest(
      "/api/v1/ai/chat",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: raw.trim(),
          language,
        }),
      },
      10000,
    );

    if (response?.ok) {

      const value: unknown = await response.json();

      if (validReply(value)) {

        return {
          answer: value.answer,
          links: [...new Set(value.links)],
        };
      }
    }

  } catch {
    // Do not expose internal provider or network errors.
  }

  return {
    answer: unavailable,
    links: ["/contact"],
  };
}
