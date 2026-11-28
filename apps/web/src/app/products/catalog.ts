export type Product = {
  slug: string;
  name: string;
  summary: string;
  status: "available" | "preparing" | "coming-soon";
  launchUrl?: string;
  actionLabel?: string;
};

const launchUrl = (slug: string) => `https://sholit.com/products/${slug}/launch`;

export const products: Product[] = [
  {
    slug: "dagu",
    name: "Dagu",
    summary: "Private messaging, voice and video calls, and online meetings.",
    status: "available",
    launchUrl: launchUrl("dagu"),
    actionLabel: "Get started free",
  },
  {
    slug: "yeneta",
    name: "Yeneta",
    summary: "An offline-first way to learn Amharic Fidel, Ge’ez numerals, and the Ethiopian calendar.",
    status: "available",
    launchUrl: launchUrl("yeneta"),
    actionLabel: "Start learning free",
  },
  {
    slug: "yeneguday",
    name: "Yeneguday",
    summary: "Product information is being prepared for the Sholit directory.",
    status: "preparing",
  },
  {
    slug: "melaex",
    name: "Melaex",
    summary: "Send parcels, carry cargo, and share rides with verified people.",
    status: "available",
    launchUrl: launchUrl("melaex"),
    actionLabel: "Create account",
  },
  {
    slug: "zmove",
    name: "Zmove",
    summary: "Ride booking and driver services for Addis Ababa.",
    status: "available",
    launchUrl: launchUrl("zmove"),
    actionLabel: "Get the app",
  },
  {
    slug: "zflow",
    name: "Zflow",
    summary: "Create documents, spreadsheets, presentations, and work with PDFs online.",
    status: "available",
    launchUrl: launchUrl("zflow"),
    actionLabel: "Open the web app",
  },
  {
    slug: "afalig",
    name: "Afalig",
    summary: "Browse local homes, vehicles, jobs, and marketplace listings.",
    status: "available",
    launchUrl: launchUrl("afalig"),
    actionLabel: "Browse listings",
  },
  {
    slug: "sholgo",
    name: "SholGo",
    summary: "A bus travel service for discovering departures and managing journeys.",
    status: "coming-soon",
  },
];

export function getProduct(slug: string) {
  return products.find((product) => product.slug === slug);
}
