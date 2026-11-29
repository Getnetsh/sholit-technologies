import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";

const STAFF_ROLES = [
  "super_admin",
  "admin",
  "support_manager",
  "content_editor",
  "hr_manager",
  "employee",
] as const;

export type StaffRole = typeof STAFF_ROLES[number];

export interface StaffSession {
  id: string;
  role: StaffRole;
  email: string | null;
  name: string | null;
  method: "password" | "supabase";
  mustChangePassword: boolean;
}

/** Ask the API who a session token belongs to; it accepts built-in and Supabase sessions. */
export async function verifyStaffToken(
  token: string,
): Promise<StaffSession | null> {
  if (
    typeof token !== "string"
    || token.length < 20
    || token.length > 4096
    || /[^A-Za-z0-9._-]/.test(token)
  ) {
    return null;
  }

  try {
    const response = await fetch(
      new URL("/api/v1/auth/me", process.env.SHOLIT_API_URL ?? "http://localhost:8000"),
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(6000),
      },
    );

    if (!response.ok) return null;

    const user = await response.json();
    const id = user?.id;
    const role = user?.role;

    if (
      typeof id !== "string"
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
      || !STAFF_ROLES.includes(role)
    ) {
      return null;
    }

    return {
      id,
      role,
      email: typeof user.email === "string" ? user.email : null,
      name: typeof user.name === "string" ? user.name : null,
      method: user.sign_in_method === "password" ? "password" : "supabase",
      mustChangePassword: user.must_change_password === true,
    };
  } catch {
    return null;
  }
}

export const getStaffSession = cache(async () => {
  const token = (await cookies())
    .get("sholit_admin_session")?.value;

  return token
    ? verifyStaffToken(token)
    : null;
});
