"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyStaffToken } from "./session-verification";
import { apiRequest } from "../content-api";

const API = () => process.env.SHOLIT_API_URL ?? "http://localhost:8000";

function setSessionCookie(jar: Awaited<ReturnType<typeof cookies>>, token: string, seconds: number) {
  jar.set("sholit_admin_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: seconds,
    path: "/admin",
  });
}

const PASSWORD_CHANGE_COOKIE = "sholit_password_change";

/** Remember that this session still uses a temporary password, so every admin page sends it to My account. */
function setPasswordChangeCookie(jar: Awaited<ReturnType<typeof cookies>>, required: boolean, seconds = 0) {
  jar.set(PASSWORD_CHANGE_COOKIE, required ? "1" : "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: required ? seconds : 0,
    path: "/admin",
  });
}

/** Sign in with a built-in Sholit password account. Returns "failed" to let Supabase try next. */
async function passwordSignIn(email: string, password: string): Promise<"failed" | "locked" | "unavailable" | { token: string; expiresIn: number; mustChange: boolean }> {
  try {
    const response = await fetch(new URL("/api/v1/auth/login", API()), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 429) return "locked";
    if (response.status === 401 || response.status === 422) return "failed";
    if (!response.ok) return "unavailable";
    const session = await response.json();
    if (typeof session.access_token !== "string" || typeof session.expires_in !== "number") return "unavailable";
    return { token: session.access_token, expiresIn: session.expires_in, mustChange: session.must_change_password === true };
  } catch {
    return "unavailable";
  }
}

export async function signIn(form: FormData) {
  const email = form.get("email");
  const password = form.get("password");
  if (typeof email !== "string" || typeof password !== "string" || email.length > 254 || password.length > 1024) {
    redirect("/admin?error=signin");
  }

  const jar = await cookies();
  const local = await passwordSignIn(email.trim(), password);
  if (typeof local === "object") {
    setSessionCookie(jar, local.token, Math.min(Math.floor(local.expiresIn), 8 * 3600));
    setPasswordChangeCookie(jar, local.mustChange, Math.min(Math.floor(local.expiresIn), 8 * 3600));
    redirect(local.mustChange ? "/admin/account?first=1" : "/admin");
  }
  if (local === "locked") redirect("/admin?error=locked");

  // Fall back to Supabase accounts when that provider is configured.
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url?.startsWith("https://") || !key) redirect(`/admin?error=${local === "unavailable" ? "unavailable" : "signin"}`);

  let token: unknown;
  let expiresIn: unknown;
  let status: number | undefined;
  try {
    const response = await fetch(new URL("/auth/v1/token?grant_type=password", url), {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), password }),
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    status = response.status;
    if (response.ok) {
      const session = await response.json();
      token = session.access_token;
      expiresIn = session.expires_in;
    }
  } catch {
    redirect("/admin?error=unavailable");
  }
  if (status === 429) redirect("/admin?error=locked");
  if (status !== undefined && status >= 500) redirect("/admin?error=unavailable");
  if (status !== undefined && (status < 200 || status >= 300)) redirect("/admin?error=signin");
  if (typeof token !== "string" || typeof expiresIn !== "number" || !Number.isFinite(expiresIn) || expiresIn < 1) {
    redirect("/admin?error=signin");
  }
  if (!(await verifyStaffToken(token))) {
    redirect("/admin?error=signin");
  }
  setSessionCookie(jar, token, Math.min(Math.floor(expiresIn), 3600));
  setPasswordChangeCookie(jar, false);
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
  setPasswordChangeCookie(jar, false);
  try {
    if (token?.startsWith("sl_")) {
      await fetch(new URL("/api/v1/auth/logout", API()), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
        redirect: "error",
      });
    } else if (token && url?.startsWith("https://") && key) {
      await fetch(new URL("/auth/v1/logout?scope=local", url), {
        method: "POST",
        headers: { apikey: key, Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(4000),
        redirect: "error",
      });
    }
  } catch {
    // The browser session is cleared even if the server is unreachable.
  }
  redirect("/admin");
}

/** Change the password of a built-in account; other sessions are signed out by the API. */
export async function changeOwnPassword(form: FormData) {
  const current = form.get("current_password");
  const password = form.get("password");
  const confirmation = form.get("confirmation");
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  if (typeof current !== "string" || typeof password !== "string" || password !== confirmation) redirect("/admin/account?error=mismatch");
  if (password.length < 12 || password.length > 1024) redirect("/admin/account?error=short");
  let status = 0;
  try {
    const response = await fetch(new URL("/api/v1/auth/password", API()), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ current_password: current, new_password: password }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    status = response.status;
  } catch {
    redirect("/admin/account?error=unavailable");
  }
  if (status === 204) {
    setPasswordChangeCookie(await cookies(), false);
    redirect("/admin/account?changed=1");
  }
  redirect(`/admin/account?error=${status === 403 ? "current" : status === 401 ? "session" : status === 429 ? "rate" : "unavailable"}`);
}

export async function requestPasswordReset(form: FormData) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const email = form.get("email");
  if (typeof email !== "string" || email.length > 254) redirect("/admin?recovery=sent");
  // Built-in password accounts: the API emails a single-use link if the address has an account.
  await apiRequest("/api/v1/auth/password-reset", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim() }),
  }, 12000);
  if (!url?.startsWith("https://") || !key) {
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

export async function setPasswordFromLink(form: FormData) {
  const resetToken = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const back = `/admin/set-password?token=${encodeURIComponent(resetToken.slice(0, 200))}`;
  if (password !== confirm) redirect(`${back}&error=match`);
  if (password.length < 12 || password.length > 1024) redirect(`${back}&error=short`);
  const response = await apiRequest("/api/v1/auth/password-reset/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: resetToken, password }),
  }, 12000);
  if (response?.status === 204) redirect("/admin?password=updated");
  redirect(`${back}&error=${response?.status === 400 ? "expired" : "unavailable"}`);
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
