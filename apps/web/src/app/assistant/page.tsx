import { AssistantForm } from "./assistant-form";
import { PageIntro } from "../page-intro";

export const metadata = { title: "Sholit Assistant | Sholit Technologies" };

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams;
  const amharic = lang === "am";
  return (
    <main id="main" className="shell section subpage public-page" lang={amharic ? "am" : "en"}>
      <PageIntro title={amharic ? "የሾሊት ረዳት" : "Sholit Assistant"} description={amharic ? "ስለ ሾሊት አገልግሎቶች ወይም ፕሮጀክት ለመጀመር ይጠይቁ። የግል ወይም ሚስጥራዊ መረጃ አያስገቡ።" : "Ask about Sholit services or how to start a project. Keep personal details and confidential information out of your question."} />
      <div className="public-panel public-form-panel"><AssistantForm language={lang === "am" ? "am" : "en"} /></div>
    </main>
  );
}
