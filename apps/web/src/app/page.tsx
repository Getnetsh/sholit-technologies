import type { Metadata } from "next";
import { HomePage } from "./home-page";

export const metadata: Metadata = {
  alternates: { languages: { en: "/", am: "/am" } },
};

export default function Home() {
  return <HomePage locale="en" />;
}
