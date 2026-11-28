import { apiRequest } from "../../../content-api";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) return new Response("Not found", { status: 404 });
  const response = await apiRequest(`/api/v1/products/${slug}`);
  if (!response?.ok) return new Response("Product is unavailable", { status: response?.status ?? 503 });
  const product = await response.json() as { slug: string; destination_url: string | null; verified: boolean; availability: string | null };
  if (!product.verified || !product.destination_url || !["active", "beta"].includes(product.availability ?? "")) {
    return new Response("Product is not currently available", { status: 404 });
  }
  let target: URL;
  try {
    target = new URL(product.destination_url);
  } catch {
    return new Response("Approved product destination is invalid", { status: 503 });
  }
  const allowedHost = slug === "afalig" ? "afalig.com" : `${slug}.sholit.com`;
  if (target.protocol !== "https:" || target.hostname.toLowerCase() !== allowedHost || target.username || target.password || (target.port && target.port !== "443") || target.search || target.hash) {
    return new Response("Approved product destination is invalid", { status: 503 });
  }
  return Response.redirect(target, 307);
}
