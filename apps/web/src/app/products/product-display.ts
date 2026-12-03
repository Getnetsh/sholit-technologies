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
  if (product.slug === "yeneguday") {
    const hasPreparedDescription = Boolean(am ? product.description_am : product.description)
      && (am ? product.description_am : product.description)
        !== (am
          ? "የዚህ ምርት መረጃ በሾሊት ማውጫ ውስጥ እየተዘጋጀ ነው።"
          : "Product information is being prepared for the Sholit directory.");
    if (!hasPreparedDescription) {
      return {
        category: (am ? product.category_am : product.category) ?? undefined,
        tagline: (am ? product.tagline_am : product.tagline) ?? undefined,
        description: am
          ? "ስለ ምርቱ ዝርዝር እና ማግኘት ዘዴ እየተዘጋጀ ያለ የወደፊት የሾሊት ምርት ሀሳብ።"
          : "A future Sholit product concept; its scope and public availability are still being prepared.",
        benefits: (am ? product.benefits_am : product.benefits) ?? [],
        cta: (am ? product.cta_label_am : product.cta_label) ?? (am ? "የምርት መረጃን ይከታተሉ" : "Follow this concept"),
      };
    }
  }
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
  const hasLandingPage = product.verified && product.landing_page_available && Boolean(product.destination_url);
  return { hasLandingPage, launchable: hasLandingPage && product.external_enabled };
}

export type ProductStatusKey = "live" | "beta" | "coming-soon" | "maintenance" | "unavailable" | "concept" | "verification-pending";

export function productStatus(product: Product, locale: Locale = "en"): { key: ProductStatusKey; label: string } {
  if (product.slug === "yeneguday") {
    return {
      key: "concept",
      label: locale === "am" ? "ሀሳብ / በዝግጅት ላይ" : "Concept",
    };
  }

  if (!product.verified) {
    return {
      key: "verification-pending",
      label: locale === "am" ? "መረጃው እየተረጋገጠ ነው" : "Verification pending",
    };
  }

  const labels: Record<ProductStatusKey, [string, string]> = {
    live: ["Live", "ዝግጁ"],
    beta: ["Beta", "የሙከራ ስሪት"],
    "coming-soon": ["Coming soon", "በቅርቡ ይመጣል"],
    maintenance: ["Maintenance", "በጥገና ላይ"],
    unavailable: ["Unavailable", "ለጊዜው አይገኝም"],
    concept: ["Concept", "ሀሳብ"],
    "verification-pending": ["Verification pending", "መረጃው እየተረጋገጠ ነው"],
  };

  const normalized = product.availability ?? "";
  const key: ProductStatusKey =
    normalized === "active" ? "live"
      : normalized === "beta" ? "beta"
      : normalized === "coming_soon" ? "coming-soon"
        : normalized === "maintenance" ? "maintenance"
          : normalized === "unavailable" ? "unavailable"
            : product.landing_page_available && product.external_enabled ? "live"
              : "coming-soon";
  const [english, amharic] = labels[key];
  return { key, label: locale === "am" ? amharic : english };
}

/** Inline style for a card's header area when an admin chose a background colour. */
export function cardBackground(product: Product) {
  return product.card_background && /^#[0-9a-fA-F]{6}$/.test(product.card_background)
    ? { background: product.card_background }
    : undefined;
}
