import type { Metadata } from "next";
import Link from "next/link";
import { amharicServices } from "./am-content";
import { ProductShowcase } from "../product-showcase";

export const metadata: Metadata = {
  title: "ሾሊት ቴክኖሎጂስ | Sholit Technologies PLC",
  description: "ሾሊት ቴክኖሎጂስ ለድርጅቶች የሶፍትዌር፣ የሰው ሰራሽ አስተውሎት እና የዲጂታል መፍትሔዎችን ያቀርባል።",
  alternates: { languages: { en: "/", am: "/am" } },
};

export default function AmharicHome() {
  return (
    <main id="main" lang="am">
      <section className="hero">
        <div className="shell section subpage">
          <Link href="/" hrefLang="en" lang="en">English</Link>
          <nav aria-label="የሾሊት ገጾች" className="form-actions page-details">
            <Link href="/am/about">ስለ እኛ</Link><Link href="/am/services">አገልግሎቶች</Link><Link href="/am/products">ምርቶች</Link>
            <Link href="/am/projects">ፕሮጀክቶች</Link><Link href="/am/insights">ጽሑፎች</Link>
            <Link href="/am/careers">ሥራዎች</Link><Link href="/am/contact">ያግኙን</Link>
          </nav>
          <h1>ዲጂታላዊውን የወደፊት ዓለም እንገነባለን።</h1>
          <p>ለድርጅቶች ተግባራዊ ችግሮችን የሚፈቱ ሶፍትዌሮችን፣ የሰው ሰራሽ አስተውሎት መፍትሔዎችን እና ደህንነታቸው የተጠበቀ ዲጂታል መድረኮችን እንገነባለን።</p>
          <div className="form-actions page-details">
            <Link className="button" href="/am/request-a-project">ፕሮጀክት ይጀምሩ</Link>
            <Link className="button button-secondary" href="/assistant?lang=am">በአማርኛ ይጠይቁ</Link>
          </div>
        </div>
      </section>
      <section className="shell section">
        <h2 className="section-intro">አገልግሎቶቻችን</h2>
        <ul className="service-grid">
          {amharicServices.map(([slug, title, description]) => (
            <li className="service" key={slug}>
              <h3><Link href={`/am/services/${slug}`}>{title}</Link></h3>
              <p>{description}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="shell section page-details" aria-label="ሌሎች አገልግሎቶች">
        <h2>ተጨማሪ መረጃ</h2>
        <p><Link href="/am/solutions">መፍትሔዎቻችን</Link> · <Link href="/am/leadership">አመራራችን</Link> · <Link href="/am/technologies">ቴክኖሎጂዎች</Link></p>
      </section>
      <ProductShowcase locale="am" />
    </main>
  );
}
