import { cookies } from "next/headers";
import { apiRequest } from "../../../../content-api";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ reference: string }> },
) {
  const { reference } = await params;
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) return new Response("Sign-in required.", { status: 401 });
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(reference)) {
    return new Response("Resume not found.", { status: 404 });
  }

  const url = new URL(request.url);
  const inline = url.searchParams.get("inline") === "1";

  const upstream = await apiRequest(
    `/api/v1/admin/applications/${reference}/cv${inline ? "?inline=true" : ""}`,
    { headers: { Authorization: `Bearer ${token}` } },
    20000,
  );
  if (!upstream?.ok) {
    return new Response("Resume unavailable.", { status: upstream?.status ?? 503 });
  }

  const contentType = upstream.headers.get("content-type") ?? "application/octet-stream";
  const contentDisposition =
    upstream.headers.get("content-disposition") ?? 'attachment; filename="resume.pdf"';

  return new Response(upstream.body, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": contentDisposition,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "Content-Security-Policy": "frame-ancestors 'self'; object-src 'none'; base-uri 'self';",
    },
  });
}
