import type { Metadata } from "next";
import { ServicesPageContent } from "./services-page-content";
import "./services-page.css";

export const metadata: Metadata = {
  title: "Services | Sholit Technologies PLC",
  description: "Explore Sholit’s software engineering, AI, cloud, cybersecurity, and digital transformation services.",
};

export default async function ServicesPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  return <ServicesPageContent locale="en" q={q} />;
}
