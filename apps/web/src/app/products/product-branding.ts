export const productBranding: Record<string, { icon?: string; cta?: string; shareImage?: string }> = {
  dagu: { icon: "/products/dagu.png", cta: "Get started free", shareImage: "/products/dagu.png" },
  yeneta: { icon: "/products/yeneta.svg", cta: "Start learning free", shareImage: "/products/yeneta-share.png" },
  // Yeneguday is intentionally left without an outbound CTA in this public directory.
  melaex: { icon: "/products/melaex.png", cta: "Create account", shareImage: "/products/melaex.png" },
  zmove: { icon: "/products/zmove.svg", cta: "Get the app", shareImage: "/products/zmove-share.png" },
  zflow: { icon: "/products/zflow.svg", cta: "Open the web app", shareImage: "/products/zflow-share.png" },
  afalig: { icon: "/products/afalig.png", cta: "Browse Listings", shareImage: "/products/afalig-share.jpeg" },
  sholgo: { icon: "/products/sholgo.svg", cta: "Search routes", shareImage: "/products/sholgo-share.png" },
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
