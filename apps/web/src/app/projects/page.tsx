import type { Metadata } from "next";
import { ProjectsPageContent } from "./projects-page-content";

export const metadata: Metadata = {
  title: "Projects | Sholit Technologies PLC",
  description: "Explore Sholit’s published projects and illustrative software concepts.",
};

export default async function ProjectsPage({ searchParams }: {
  searchParams: Promise<{ q?: string | string[]; category?: string | string[] }>;
}) {
  return <ProjectsPageContent locale="en" searchParams={await searchParams} />;
}
