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
