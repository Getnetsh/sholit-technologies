import type { Metadata } from "next";
import { ProjectsPageContent } from "../../projects/projects-page-content";

export const metadata: Metadata = {
  title: "ፕሮጀክቶች | ሾሊት ቴክኖሎጂስ",
  description: "የሾሊት ፕሮጀክቶችን እና የሶፍትዌር ጽንሰ-ሐሳቦችን ያስሱ።",
  alternates: { languages: { am: "/am/projects", en: "/projects" } },
};

export default async function AmharicProjectsPage({ searchParams }: {
  searchParams: Promise<{ q?: string | string[]; category?: string | string[] }>;
}) {
  return <ProjectsPageContent locale="am" searchParams={await searchParams} />;
}
