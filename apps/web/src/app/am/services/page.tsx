import type { Metadata } from "next";
import { ServicesPageContent } from "../../services/services-page-content";
import "../../services/services-page.css";

export const metadata: Metadata = {
  title: "አገልግሎቶቻችን | ሾሊት ቴክኖሎጂስ",
  description: "የሾሊት ቴክኖሎጂስ የሶፍትዌር፣ የሰው ሰራሽ አስተውሎት፣ የደመና እና የሳይበር ደህንነት አገልግሎቶች።",
  alternates: { languages: { am: "/am/services", en: "/services" } },
};

export default async function AmharicServices({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  return <ServicesPageContent locale="am" q={q} />;
}
