import { apiRequest } from "../../content-api";

// Serve images that staff uploaded in the admin area (stored by the API).
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) return new Response("Not found", { status: 404 });
  const response = await apiRequest(`/api/v1/media/${id}`);
  if (!response?.ok) return new Response("Not found", { status: response?.status === 404 ? 404 : 503 });
  const type = response.headers.get("content-type") ?? "";
  if (!/^image\/(png|jpeg|gif|webp)$/.test(type)) return new Response("Not found", { status: 404 });
  return new Response(response.body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
