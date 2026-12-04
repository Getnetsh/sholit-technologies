import Link from "next/link";
import { PageIntro } from "../page-intro";
import { guideText, topicFor, type Guide } from "./guides";

export function GuideDetailContent({ guide, locale }: { guide: Guide; locale: "en" | "am" }) {
  const am = locale === "am";
  const [topic, label] = topicFor(guide);
  const text = guideText(guide, locale);
  const amTopicLabels: Record<string, string> = {
    ai: "ሰው ሰራሽ አስተውሎት",
    software: "የሶፍትዌር ምህንድስና",
    cloud: "ደመና እና DevOps",
    security: "የሳይበር ደህንነት",
    data: "መረጃ እና ትንተና",
    transformation: "ዲጂታል ለውጥ",
  };

  return (
    <main id="main" className="shell section subpage public-page" lang={locale}>
      <PageIntro
        title={text.title}
        description={text.summary}
        backHref={am ? "/am/insights" : "/insights"}
        backLabel={am ? "ጽሑፎችና ማስተዋሎች" : "Blog & Insights"}
      />
      <article className="public-panel published-body page-details">
        {text.sections.map(([heading, paragraph]) => (
          <section key={heading} className="page-details"><h2>{heading}</h2><p>{paragraph}</p></section>
        ))}
        <Link className="button" href={`${am ? "/am/insights" : "/insights"}?topic=${topic}#article-list`}>
          {am ? `ተጨማሪ ስለ ${amTopicLabels[topic]}` : `More about ${label}`}
        </Link>
      </article>
    </main>
  );
}
