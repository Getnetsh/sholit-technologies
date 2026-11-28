"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyStaffToken } from "./session-verification";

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
  if (typeof token !== "string" || typeof expiresIn !== "number" || !Number.isFinite(expiresIn) || expiresIn < 1) {
    redirect("/admin?error=signin");
  }
  const jar = await cookies();
  if (!(await verifyStaffToken(token))) {
    redirect("/admin?error=signin");
  }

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

export async function requestPasswordReset(form: FormData) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const email = form.get("email");
  if (!url?.startsWith("https://") || !key || typeof email !== "string" || email.length > 254) {
    redirect("/admin?recovery=sent");
  }
  const siteOrigin = process.env.SHOLIT_SITE_URL ?? "http://localhost:3000";
  try {
    const recoveryUrl = new URL("/auth/v1/recover", url);
    recoveryUrl.searchParams.set("redirect_to", new URL("/admin/reset-password", siteOrigin).href);
    await fetch(recoveryUrl, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), gotrue_meta_security: {} }),
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
  } catch {
    // Keep the response identical for known and unknown accounts.
  }
  redirect("/admin?recovery=sent");
}

export async function updatePassword(form: FormData) {
  const password = form.get("password");
  const confirmation = form.get("confirmation");
  if (typeof password !== "string" || password.length < 12 || password.length > 1024 || password !== confirmation) {
    redirect("/admin/reset-password?error=invalid");
  }
  const token = (await cookies()).get("sholit_admin_session")?.value;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url?.startsWith("https://") || !key) redirect("/admin/reset-password?error=expired");
  let updated = false;
  try {
    const response = await fetch(new URL("/auth/v1/user", url), {
      method: "PUT",
      headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    updated = response.ok;
  } catch {
    redirect("/admin/reset-password?error=unavailable");
  }
  if (!updated) redirect("/admin/reset-password?error=invalid");
  const jar = await cookies();
  jar.set("sholit_admin_session", "", { maxAge: 0, path: "/admin", httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" });
  redirect("/admin?password=updated");
}
