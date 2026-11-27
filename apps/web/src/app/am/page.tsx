import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "ሾሊት ቴክኖሎጂስ | Sholit Technologies PLC",
  description: "ሾሊት ቴክኖሎጂስ ለድርጅቶች የሶፍትዌር፣ የሰው ሰራሽ አስተውሎት እና የዲጂታል መፍትሔዎችን ያቀርባል።",
  alternates: { languages: { en: "/", am: "/am" } },
};

const services = [
  ["custom-software", "ብጁ ሶፍትዌር", "የድር፣ የሞባይል እና የድርጅት መተግበሪያዎች።"],
  ["artificial-intelligence", "ሰው ሰራሽ አስተውሎት", "ተደጋጋሚ ሥራዎችን ራስ-ሰር ማድረግ እና መረጃን መተንተን።"],
  ["cloud-devops", "የደመና አገልግሎት", "የደመና ሥርዓት ንድፍ፣ ፍልሰት እና ክትትል።"],
  ["cybersecurity", "የሳይበር ደህንነት", "የመተግበሪያዎችን እና የመረጃን ደህንነት መጠበቅ።"],
  ["data-analytics", "የመረጃ ትንተና", "የመረጃ ምንጮችን ማገናኘት እና ሪፖርቶችን ማዘጋጀት።"],
  ["digital-transformation", "ዲጂታል ለውጥ", "ነባር ሥርዓቶችን ማዘመን እና የሥራ ሂደቶችን ማቃለል።"],
  ["it-consulting", "የቴክኖሎጂ ምክር", "ለሥርዓት ንድፍ፣ ጥገና እና ቴክኒካዊ ውሳኔዎች ድጋፍ።"],
  ["product-design", "የምርት ንድፍ", "የተጠቃሚ ጥናት፣ የሙከራ ናሙናዎች እና የንድፍ ሥርዓቶች።"],
];

export default function AmharicHome() {
  return (
    <main id="main" lang="am">
      <section className="hero">
        <div className="shell section subpage">
          <Link href="/" hrefLang="en" lang="en">English</Link>
          <h1>ዲጂታላዊውን የወደፊት ዓለም እንገነባለን።</h1>
          <p>ለድርጅቶች ተግባራዊ ችግሮችን የሚፈቱ ሶፍትዌሮችን፣ የሰው ሰራሽ አስተውሎት መፍትሔዎችን እና ደህንነታቸው የተጠበቀ ዲጂታል መድረኮችን እንገነባለን።</p>
          <div className="form-actions page-details">
            <Link className="button" href="/request-a-project" hrefLang="en">ፕሮጀክት ይጀምሩ (English)</Link>
            <Link className="button button-secondary" href="/assistant?lang=am">በአማርኛ ይጠይቁ</Link>
          </div>
        </div>
      </section>
      <section className="shell section">
        <h2 className="section-intro">አገልግሎቶቻችን</h2>
        <ul className="service-grid">
          {services.map(([slug, title, description]) => (
            <li className="service" key={slug}>
              <h3><Link href={`/services/${slug}`} hrefLang="en">{title}</Link></h3>
              <p>{description}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
