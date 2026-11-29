import type { Metadata } from "next";
import { ContactPageContent } from "../../contact/contact-page-content";

export const metadata: Metadata = {
  title: "ያግኙን | ሾሊት ቴክኖሎጂስ",
  description: "ለጥያቄዎችዎ ወይም ለፕሮጀክት ሀሳብዎ የሾሊት ቡድንን ያግኙ።",
  alternates: { languages: { am: "/am/contact", en: "/contact" } },
};

export default function AmharicContactPage() {
  return <ContactPageContent locale="am" />;
}
