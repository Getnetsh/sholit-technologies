import { apiRequest } from "../../../content-api";
import { approvedExternalRedirect } from "../../../external-redirect";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) return new Response("Not found", { status: 404 });
  const response = await apiRequest(`/api/v1/products/${slug}`);
  if (!response?.ok) return new Response("Product is unavailable", { status: response?.status ?? 503 });
  const product = await response.json() as { slug: string; destination_url: string | null; external_enabled: boolean; landing_page_available: boolean; verified: boolean };
  if (!product.verified || !product.external_enabled || !product.landing_page_available || !product.destination_url) {
    return new Response("Product is not currently available", { status: 404 });
  }
  return approvedExternalRedirect(product.destination_url);
}
