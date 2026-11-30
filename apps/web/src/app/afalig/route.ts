import { apiRequest } from "../content-api";
import { approvedExternalRedirect } from "../external-redirect";

export async function GET(request: Request) {
  const response = await apiRequest("/api/v1/products/afalig");
  if (!response?.ok) return new Response("Product is unavailable", { status: response?.status ?? 503 });
  const product = await response.json() as { destination_url: string | null; verified: boolean; availability: string | null };
  if (!product.verified || product.destination_url !== "https://afalig.com" || !["active", "beta"].includes(product.availability ?? "")) {
    return new Response("Product is not currently available", { status: 404 });
  }
  return approvedExternalRedirect("https://afalig.com");
}
