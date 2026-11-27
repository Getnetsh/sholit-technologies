"use client";

import Link from "next/link";
import { useActionState } from "react";
import { askAssistant } from "./actions";

const labels: Record<string, string> = {
  "/services/custom-software": "Custom software",
  "/services/artificial-intelligence": "Artificial intelligence",
  "/services/cloud-devops": "Cloud & DevOps",
  "/request-a-project": "Start a project",
  "/contact": "Contact Sholit",
};

export function AssistantForm({ language }: { language: "en" | "am" }) {
  const [result, action, pending] = useActionState(askAssistant, { answer: "", links: [] });
  return (
    <div className="page-details">
      <form className="inquiry-form" action={action}>
        <label>Answer language
          <select name="language" defaultValue={language}>
            <option value="en">English</option>
            <option value="am" lang="am">አማርኛ</option>
          </select>
        </label>
        <label>Your question<textarea name="message" minLength={3} maxLength={500} rows={4} required /></label>
        <button className="button" type="submit" disabled={pending}>{pending ? "Getting an answer…" : "Ask Sholit"}</button>
      </form>
      {result.answer && (
        <div className="service page-details" role="status">
          <p className="published-body">{result.answer}</p>
          <ul>{result.links.filter((link) => Object.hasOwn(labels, link)).map((link) => <li key={link}><Link href={link}>{labels[link]}</Link></li>)}</ul>
        </div>
      )}
    </div>
  );
}
