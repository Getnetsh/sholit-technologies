"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function signIn(form: FormData) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const email = form.get("email");
  const password = form.get("password");
  if (!url?.startsWith("https://") || !key || typeof email !== "string" || typeof password !== "string") {
    redirect("/admin?error=signin");
  }
  if (email.length > 254 || password.length > 1024) redirect("/admin?error=signin");

  let token: unknown;
  let expiresIn: unknown;
  try {
    const response = await fetch(new URL("/auth/v1/token?grant_type=password", url), {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), password }),
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    if (response.ok) {
      const session = await response.json();
      token = session.access_token;
      expiresIn = session.expires_in;
    }
  } catch {
    redirect("/admin?error=unavailable");
  }
  if (typeof token !== "string" || typeof expiresIn !== "number" || expiresIn <= 0) {
    redirect("/admin?error=signin");
  }
  const jar = await cookies();
  jar.set("sholit_admin_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: Math.min(Math.floor(expiresIn), 3600),
    path: "/admin",
  });
  redirect("/admin");
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get("sholit_admin_session")?.value;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  jar.set("sholit_admin_session", "", {
    maxAge: 0,
    path: "/admin",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  });
  if (token && url?.startsWith("https://") && key) {
    try {
      await fetch(new URL("/auth/v1/logout?scope=local", url), {
        method: "POST",
        headers: { apikey: key, Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(4000),
        redirect: "error",
      });
    } catch {
      // The local browser session is cleared even if the provider is unreachable.
    }
  }
  redirect("/admin");
}
