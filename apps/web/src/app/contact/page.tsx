import type { Metadata } from "next";
import { ContactPageContent } from "./contact-page-content";

export const metadata: Metadata = {
  title: "Contact Us | Sholit Technologies PLC",
  description: "Get in touch with Sholit Technologies PLC about your technology project or service inquiry.",
  alternates: { languages: { en: "/contact", am: "/am/contact" } },
};

export default function ContactPage() {
  return <ContactPageContent locale="en" />;
}
