export const productBranding: Record<string, { icon?: string; cta?: string }> = {
  dagu: { icon: "/products/dagu.png", cta: "Get started free" },
  yeneta: { icon: "/products/yeneta.svg", cta: "Start learning free" },
  // Yeneguday is intentionally left without an outbound CTA in this public directory.
  melaex: { icon: "/products/melaex.png", cta: "Create account" },
  zmove: { icon: "/products/zmove.svg", cta: "Get the app" },
  zflow: { icon: "/products/zflow.svg", cta: "Open the web app" },
  afalig: { icon: "/products/afalig.png", cta: "Browse Listings" },
  sholgo: { icon: "/products/sholgo.svg", cta: "Search routes" },
};

export const productDescriptions: Record<string, string> = {
  dagu: "Private messaging, voice and video calls, and online meetings.",
  yeneta: "An offline-first way to learn Amharic Fidel, Ge’ez numerals, and the Ethiopian calendar.",
  yeneguday: "Product information is being prepared for the Sholit directory.",
  melaex: "Send parcels, carry cargo, and share rides with verified people.",
  zmove: "Ride booking and driver services for Addis Ababa.",
  zflow: "Create documents, spreadsheets, presentations, and work with PDFs online.",
  afalig: "Browse local homes, vehicles, jobs, and marketplace listings.",
  sholgo: "A bus travel service for discovering departures and managing journeys.",
};
