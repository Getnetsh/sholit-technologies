import { cookies } from "next/headers";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return Response.json({ error: "invalid" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url?.startsWith("https://") || !key) return Response.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });

  let token: unknown;
  try {
    const body = await request.json();
    token = body?.accessToken;
  } catch {
    return Response.json({ error: "invalid" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  if (typeof token !== "string" || token.length < 20 || token.length > 4096) {
    return Response.json({ error: "invalid" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const verification = await fetch(new URL("/auth/v1/user", url), {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
      redirect: "error",
    });
    if (!verification.ok) return Response.json({ error: "invalid" }, { status: 400, headers: { "Cache-Control": "no-store" } });
    await verification.body?.cancel();
    const response = Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    (await cookies()).set("sholit_admin_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 900,
      path: "/admin",
    });
    return response;
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
