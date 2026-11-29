// Everything a product card or page shows comes from the admin product registry.
// These helpers only pick the right language and fill in neutral text for empty fields.

export type Product = {
  slug: string;
  name: string;
  sholit_domain: string;
  destination_url: string | null;
  category: string | null;
  tagline: string | null;
  description: string | null;
  audience: string | null;
  benefits: string[];
  category_am: string | null;
  tagline_am: string | null;
  description_am: string | null;
  benefits_am: string[] | null;
  cta_label: string | null;
  cta_label_am: string | null;
  logo_url: string | null;
  logo_alt: string | null;
  image_url: string | null;
  image_alt: string | null;
  card_background: string | null;
  availability: string | null;
  verified: boolean;
  external_enabled: boolean;
  landing_page_available: boolean;
};

export type Locale = "en" | "am";

export function productText(product: Product, locale: Locale) {
  const am = locale === "am";
  return {
    category: (am ? product.category_am : product.category) ?? undefined,
    tagline: (am ? product.tagline_am : product.tagline) ?? undefined,
    description: (am ? product.description_am : product.description)
      ?? (am ? "የዚህ ምርት ዝርዝር መረጃ በአማርኛ እየተዘጋጀ ነው።" : "A product in the Sholit ecosystem."),
    benefits: (am ? product.benefits_am : product.benefits) ?? [],
    cta: (am ? product.cta_label_am : product.cta_label) ?? (am ? "የምርት ድረ ገጹን ይክፈቱ" : `Open ${product.name}`),
  };
}

export function productLinks(product: Product) {
  const hasLandingPage = product.landing_page_available && Boolean(product.destination_url);
  return { hasLandingPage, launchable: hasLandingPage && product.external_enabled };
}

/** Inline style for a card's header area when an admin chose a background colour. */
export function cardBackground(product: Product) {
  return product.card_background && /^#[0-9a-fA-F]{6}$/.test(product.card_background)
    ? { background: product.card_background }
    : undefined;
}
