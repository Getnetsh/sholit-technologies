"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest } from "../../content-api";
import { isStaffRole } from "./staff-roles";
import { errorReason } from "../admin-uploads";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function token() {
  const value = (await cookies()).get("sholit_admin_session")?.value;
  if (!value) redirect("/admin");
  return value;
}

function errorCode(status: number | undefined) {
  if (status === 403) return "permissions";
  if (status === 409) return "exists";
  if (status === 422) return "email";
  if (status === 429) return "rate";
  if (status === 401) return "session";
  return "unavailable";
}

export async function inviteStaff(form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const role = String(form.get("role") ?? "");
  if (!email || email.length > 254 || !email.includes("@") || !isStaffRole(role)) redirect("/admin/staff?error=email");
  const response = await apiRequest("/api/v1/admin/staff", {
    method: "POST",
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, role }),
  }, 12000);
  if (response?.status !== 201) redirect(`/admin/staff?error=${errorCode(response?.status)}`);
  redirect(`/admin/staff?invited=${encodeURIComponent(email)}`);
}

export async function changeStaffRole(form: FormData) {
  const id = String(form.get("id") ?? "");
  const email = String(form.get("email") ?? "");
  const raw = String(form.get("role") ?? "");
  const role = raw === "remove" ? null : raw;
  if (!UUID.test(id) || (role !== null && !isStaffRole(role))) redirect("/admin/staff?error=unavailable");
  const response = await apiRequest(`/api/v1/admin/staff/${id}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ role }),
  }, 12000);
  if (!response?.ok) redirect(`/admin/staff?error=${errorCode(response?.status)}`);
  redirect(`/admin/staff?${role ? "updated" : "removed"}=${encodeURIComponent(email.slice(0, 254))}`);
}

function loginError(status: number | undefined) {
  return status === 422 ? "details" : errorCode(status);
}

export async function createPasswordAccount(form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const role = String(form.get("role") ?? "");
  const password = String(form.get("password") ?? "");
  if (!email || email.length > 254 || !email.includes("@") || !isStaffRole(role)) redirect("/admin/staff?error=email");
  if (password.length < 12 || password.length > 1024) redirect("/admin/staff?error=password");
  const response = await apiRequest("/api/v1/admin/staff-logins", {
    method: "POST",
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, name: name || null, role, password }),
  }, 12000);
  if (response?.status !== 201) redirect(`/admin/staff?error=${loginError(response?.status)}`);
  redirect(`/admin/staff?created=${encodeURIComponent(email)}`);
}

export async function updatePasswordAccount(form: FormData) {
  const id = String(form.get("id") ?? "");
  const email = String(form.get("email") ?? "").slice(0, 254);
  const intent = String(form.get("intent") ?? "");
  if (!UUID.test(id)) redirect("/admin/staff?error=unavailable");
  let change: Record<string, unknown>;
  if (intent === "role") {
    const role = String(form.get("role") ?? "");
    if (!isStaffRole(role)) redirect("/admin/staff?error=unavailable");
    change = { role };
  } else if (intent === "password") {
    const password = String(form.get("password") ?? "");
    if (password.length < 12 || password.length > 1024) redirect("/admin/staff?error=password");
    change = { password, active: true };
  } else if (intent === "deactivate" || intent === "activate") {
    change = { active: intent === "activate" };
  } else {
    redirect("/admin/staff?error=unavailable");
  }
  const response = await apiRequest(`/api/v1/admin/staff-logins/${id}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    body: JSON.stringify(change),
  }, 12000);
  if (!response?.ok) redirect(`/admin/staff?error=${loginError(response?.status)}`);
  const outcome = intent === "password" ? "reset" : intent === "role" ? "updated" : intent === "deactivate" ? "deactivated" : "activated";
  redirect(`/admin/staff?${outcome}=${encodeURIComponent(email)}`);
}

// ---- Per-account support actions (account details page) ------------------------------

async function accountRequest(id: string, path: string, init: RequestInit) {
  return apiRequest(`/api/v1/admin/staff-logins/${id}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  }, 15000);
}

async function backToAccount(id: string, response: Response | null, done: string): Promise<never> {
  if (response?.ok) redirect(`/admin/staff/${id}?done=${done}`);
  if (response?.status === 401) redirect("/admin");
  const reason = response ? await errorReason(response) : "The account service didn’t respond. Try again shortly.";
  redirect(`/admin/staff/${id}?error=${encodeURIComponent(reason)}`);
}

export async function supportAccount(form: FormData) {
  const id = String(form.get("id") ?? "");
  const intent = String(form.get("intent") ?? "");
  if (!UUID.test(id)) redirect("/admin/staff?error=unavailable");
  if (intent === "profile") {
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const name = String(form.get("name") ?? "").trim().slice(0, 120);
    await backToAccount(id, await accountRequest(id, "", { method: "PATCH", body: JSON.stringify({ email, name }) }), "profile");
  }
  if (intent === "unlock") await backToAccount(id, await accountRequest(id, "", { method: "PATCH", body: JSON.stringify({ unlock: true }) }), "unlocked");
  if (intent === "sign-out") await backToAccount(id, await accountRequest(id, "/sign-out", { method: "POST" }), "signed-out");
  if (intent === "send-reset") await backToAccount(id, await accountRequest(id, "/send-reset", { method: "POST" }), "reset-sent");
  if (intent === "password") {
    const password = String(form.get("password") ?? "");
    if (password.length < 12 || password.length > 1024) redirect(`/admin/staff/${id}?error=${encodeURIComponent("Use a temporary password of at least 12 characters.")}`);
    await backToAccount(id, await accountRequest(id, "", { method: "PATCH", body: JSON.stringify({ password, active: true }) }), "password");
  }
  if (intent === "role") {
    const role = String(form.get("role") ?? "");
    if (!isStaffRole(role)) redirect(`/admin/staff/${id}?error=${encodeURIComponent("Choose a role.")}`);
    await backToAccount(id, await accountRequest(id, "", { method: "PATCH", body: JSON.stringify({ role }) }), "role");
  }
  if (intent === "activate" || intent === "deactivate") {
    await backToAccount(id, await accountRequest(id, "", { method: "PATCH", body: JSON.stringify({ active: intent === "activate" }) }), intent === "activate" ? "activated" : "deactivated");
  }
  redirect(`/admin/staff/${id}`);
}
