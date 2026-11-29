import type { Metadata } from "next";
import { HomePage } from "../home-page";

export const metadata: Metadata = {
  title: "ሾሊት ቴክኖሎጂስ | Sholit Technologies PLC",
  description: "ሾሊት ቴክኖሎጂስ ለድርጅቶች የሶፍትዌር፣ የሰው ሰራሽ አስተውሎት እና የዲጂታል መፍትሔዎችን ያቀርባል።",
  alternates: { languages: { en: "/", am: "/am" } },
};

export default function AmharicHome() {
  return <HomePage locale="am" />;
}
