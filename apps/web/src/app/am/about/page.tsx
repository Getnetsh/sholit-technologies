import type { Metadata } from "next";
import { AboutPageContent } from "../../about/about-page-content";

export const metadata: Metadata = {
  title: "ስለ እኛ | ሾሊት ቴክኖሎጂስ",
  description: "የሾሊት ቴክኖሎጂስ ተልዕኮ፣ ራዕይ፣ እሴቶች እና መሥራቾች።",
  alternates: { languages: { am: "/am/about", en: "/about" } },
};

export default function AmharicAboutPage() {
  return <AboutPageContent locale="am" />;
}
