import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { amharicServices } from "./am-content";
import { ProductsShowcase } from "../products/components";

export const metadata: Metadata = {
  title: "ሾሊት ቴክኖሎጂስ | Sholit Technologies PLC",
  description: "ሾሊት ቴክኖሎጂስ ለድርጅቶች የሶፍትዌር፣ የሰው ሰራሽ አስተውሎት እና የዲጂታል መፍትሔዎችን ያቀርባል።",
  alternates: { languages: { en: "/", am: "/am" } },
};

export default function AmharicHome() {
  return (
    <main id="main" lang="am">
      <section className="hero am-home-hero">
        <div className="shell section subpage am-home-hero-inner">
          <div className="am-home-hero-copy">
            <h1>ዲጂታላዊውን የወደፊት ዓለም እንገነባለን።</h1>
            <p>ለድርጅቶች ተግባራዊ ችግሮችን የሚፈቱ ሶፍትዌሮችን፣ የሰው ሰራሽ አስተውሎት መፍትሔዎችን እና ደህንነታቸው የተጠበቀ ዲጂታል መድረኮችን እንገነባለን።</p>
            <div className="form-actions page-details">
              <Link className="button" href="/am/request-a-project">ፕሮጀክት ይጀምሩ</Link>
              <Link className="button button-secondary" href="/assistant?lang=am">በአማርኛ ይጠይቁ</Link>
            </div>
          </div>
          <div className="am-home-hero-art" aria-hidden="true">
            <Image src="/images/sholit-globe.webp" alt="" fill priority sizes="(max-width: 800px) 100vw, 48vw" />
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
      <ProductsShowcase locale="am" />
    </main>
  );
}
