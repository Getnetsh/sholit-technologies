"use client";

import Link from "next/link";
import { useActionState } from "react";
import { askAssistant } from "./actions";

const englishLabels: Record<string, string> = {
  "/services/custom-software": "Custom software",
  "/services/artificial-intelligence": "Artificial intelligence",
  "/services/cloud-devops": "Cloud & DevOps",
  "/request-a-project": "Start a project",
  "/contact": "Contact Sholit",
};

const amharicLabels: Record<string, string> = {
  "/services/custom-software": "ብጁ ሶፍትዌር",
  "/services/artificial-intelligence": "ሰው ሰራሽ አስተውሎት",
  "/services/cloud-devops": "ደመና እና DevOps",
  "/request-a-project": "ፕሮጀክት ይጀምሩ",
  "/contact": "ሾሊትን ያግኙ",
};

export function AssistantForm({ language }: { language: "en" | "am" }) {
  const [result, action, pending] = useActionState(askAssistant, { answer: "", links: [] });
  const labels = language === "am" ? amharicLabels : englishLabels;
  return (
    <div className="page-details">
      <form className="inquiry-form" action={action}>
        <label>{language === "am" ? "የመልስ ቋንቋ" : "Answer language"}
          <select name="language" defaultValue={language}>
            <option value="en">English</option>
            <option value="am" lang="am">አማርኛ</option>
          </select>
        </label>
        <label>{language === "am" ? "ጥያቄዎ" : "Your question"}<textarea name="message" minLength={3} maxLength={500} rows={4} required /></label>
        <button className="button" type="submit" disabled={pending}>{pending ? (language === "am" ? "መልስ እየፈለግን ነው…" : "Getting an answer…") : (language === "am" ? "ሾሊትን ይጠይቁ" : "Ask Sholit")}</button>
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
