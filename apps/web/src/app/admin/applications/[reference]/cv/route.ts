import { cookies } from "next/headers";
import { apiRequest } from "../../../../content-api";

export async function GET(_request: Request, { params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) return new Response("Sign-in required.", { status: 401 });
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(reference)) return new Response("Resume not found.", { status: 404 });
  const upstream = await apiRequest(`/api/v1/admin/applications/${reference}/cv`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!upstream?.ok) return new Response("Resume unavailable.", { status: upstream?.status ?? 503 });
  return new Response(upstream.body, { headers: {
    "Content-Type": "application/octet-stream",
    "Content-Disposition": 'attachment; filename="resume.pdf"',
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
