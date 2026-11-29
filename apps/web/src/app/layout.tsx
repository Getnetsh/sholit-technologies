import type { Metadata } from "next";
import type { ReactNode } from "react";
import PublicSiteShell from "./public-site-shell";
import { siteUrl } from "./site-url";
import { shellCopy } from "./site-copy-server";
import "./globals.css";
import "./mockup-home.css";
import "./site-theme.css";
import "./customer-journey.css";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: "Sholit Technologies PLC",
  description: "Sholit Technologies PLC builds software, AI, and digital platforms for organizations.",
  openGraph: {
    type: "website",
    siteName: "Sholit Technologies",
    title: "Sholit Technologies PLC",
    description: "Software engineering, AI, and digital products built for everyday work.",
    images: [{ url: "/og/site", width: 1200, height: 630, alt: "Sholit Technologies" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sholit Technologies PLC",
    description: "Software engineering, AI, and digital products built for everyday work.",
    images: ["/og/site"],
  },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const copy = await shellCopy();
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <PublicSiteShell copy={copy}>{children}</PublicSiteShell>
      </body>
    </html>
  );
}
