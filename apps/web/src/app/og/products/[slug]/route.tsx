import { PRODUCT_CARDS, renderCard } from "../../og-card";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(PRODUCT_CARDS).filter((slug) => slug !== "yeneguday").map((slug) => ({ slug }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const card = PRODUCT_CARDS[slug];
  if (!card) return new Response("Not found", { status: 404 });
  return renderCard({ ...card, footer: `sholit.com/products/${slug}` });
}
