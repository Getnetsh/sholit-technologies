import type { Metadata } from "next";
import { InsightsPageContent } from "../../insights/insights-page-content";

export const metadata: Metadata = {
  title: "ጽሑፎችና ማስተዋሎች | ሾሊት ቴክኖሎጂስ",
  description: "ስለ ሶፍትዌር ምህንድስና፣ ሰው ሰራሽ አስተውሎት፣ ደመና፣ የሳይበር ደህንነት እና ዲጂታል ለውጥ ጽሑፎችን ያስሱ።",
  alternates: { languages: { am: "/am/insights", en: "/insights" } },
};

export default async function AmharicInsightsPage({ searchParams }: {
  searchParams: Promise<{ topic?: string | string[]; q?: string | string[]; page?: string | string[] }>;
}) {
  return <InsightsPageContent locale="am" searchParams={await searchParams} />;
}
