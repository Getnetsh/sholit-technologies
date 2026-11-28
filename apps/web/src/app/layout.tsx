import type { Metadata } from "next";
import type { ReactNode } from "react";
import PublicSiteShell from "./public-site-shell";
import { siteUrl } from "./site-url";
import "./globals.css";
import "./mockup-home.css";
import "./site-theme.css";
import "./customer-journey.css";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: "Sholit Technologies PLC",
  description: "Sholit Technologies PLC builds software, AI, and digital platforms for organizations.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <PublicSiteShell>{children}</PublicSiteShell>
      </body>
    </html>
  );
}
