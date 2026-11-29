import { AssistantForm } from "./assistant-form";
import { PageIntro } from "../page-intro";
import { siteCopy } from "../site-copy-server";

export const metadata = { title: "Sholit Assistant | Sholit Technologies" };

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams;
  const amharic = lang === "am";
  const c = await siteCopy(amharic ? "am" : "en");
  return (
    <main id="main" className="shell section subpage public-page" lang={amharic ? "am" : "en"}>
      <PageIntro title={c("page.assistant.title") ?? ""} description={c("page.assistant.description") ?? undefined} />
      <div className="public-panel public-form-panel"><AssistantForm language={lang === "am" ? "am" : "en"} /></div>
    </main>
  );
}
