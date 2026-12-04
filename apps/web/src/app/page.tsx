import type { Metadata } from "next";
import { HomePage } from "./home-page";

export const metadata: Metadata = {
  title: "Sholit Technologies | Custom Software, AI & Cloud",
  description: "Sholit Technologies builds custom web and mobile software, AI solutions, and secure cloud platforms for organizations.",
  alternates: { languages: { en: "/", am: "/am" } },
  openGraph: {
    title: "Sholit Technologies | Custom Software, AI & Cloud",
    description: "Custom software, AI solutions, and secure cloud platforms for organizations.",
  },
  twitter: {
    title: "Sholit Technologies | Custom Software, AI & Cloud",
    description: "Custom software, AI solutions, and secure cloud platforms for organizations.",
  },
};

export default function Home() {
  return <HomePage locale="en" />;
}
