"use server";

type Result = { message: string } & ({ success: false } | { success: true; reference: string });
type Kind = "contact" | "project";

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function submitInquiry(kind: Kind, _previous: Result, form: FormData): Promise<Result> {
  if (kind !== "contact" && kind !== "project") {
    return { success: false, message: "Invalid submission type." };
  }

  const optional = (name: string) => field(form, name) || null;
  const common = {
    name: field(form, "name"),
    email: field(form, "email"),
    company: optional("company"),
    consent: form.get("consent") === "on",
  };
  const details = kind === "contact"
    ? { telephone: optional("telephone"), service: optional("service"), subject: field(form, "subject"), message: field(form, "message") }
    : {
      project_type: field(form, "project_type"),
      requirements: field(form, "requirements"),
      budget: optional("budget"),
      timeline: optional("timeline"),
      ...(optional("telephone") ? { telephone: optional("telephone") } : {}),
    };
  const endpoint = kind === "contact" ? "contact" : "project-inquiries";
  const api = process.env.SHOLIT_API_URL ?? "http://localhost:8000";

  try {
    const response = await fetch(new URL("/api/v1/" + endpoint, api), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...common, ...details }),
      signal: AbortSignal.timeout(10000),
    });
    if (response.status === 422) {
      return { success: false, message: "Check the required fields, enter a valid email, and confirm consent." };
    }
    if (response.status === 429) {
      return { success: false, message: "Too many submissions right now. Wait a minute and try again." };
    }
    if (response.status === 201) {
      const { reference } = await response.json();
      if (typeof reference === "string") {
        return { success: true, message: "Your inquiry was received.", reference };
      }
    }
  } catch {
    return { success: false, message: "We could not confirm your submission. Check your connection and try again." };
  }
  return { success: false, message: "The inquiry service is temporarily unavailable. Try again later." };
}
