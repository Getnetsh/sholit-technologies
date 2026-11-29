"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest } from "../../content-api";
import { isStaffRole } from "./staff-roles";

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
