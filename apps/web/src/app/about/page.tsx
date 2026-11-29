import type { Metadata } from "next";
import { AboutPageContent } from "./about-page-content";

export const metadata: Metadata = {
  title: "About Us | Sholit Technologies PLC",
  description: "Meet the founders of Sholit Technologies PLC and explore the mission, vision, and principles behind our work.",
  alternates: { languages: { en: "/about", am: "/am/about" } },
};

export default function AboutPage() {
  return <AboutPageContent locale="en" />;
}
