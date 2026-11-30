import type { Metadata } from "next";
import { InsightsPageContent } from "./insights-page-content";

export const metadata: Metadata = {
  title: "Blog & Insights | Sholit Technologies PLC",
  description: "Read technical guides and Sholit articles on software engineering, AI, cloud, cybersecurity, data, and digital transformation.",
  alternates: { languages: { en: "/insights", am: "/am/insights" } },
};

export default async function InsightsPage({ searchParams }: {
  searchParams: Promise<{ topic?: string | string[]; q?: string | string[]; page?: string | string[] }>;
}) {
  return <InsightsPageContent locale="en" searchParams={await searchParams} />;
}
