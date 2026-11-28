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
}

export async function verifyStaffToken(
  token: string,
): Promise<StaffSession | null> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (
    !url?.startsWith("https://")
    || !key
    || typeof token !== "string"
    || token.length < 20
    || token.length > 4096
    || /[^A-Za-z0-9._-]/.test(token)
  ) {
    return null;
  }

  try {
    const response = await fetch(
      new URL("/auth/v1/user", url),
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(6000),
      },
    );

    if (!response.ok) return null;

    const user = await response.json();

    const id = user?.id;
    const role = user?.app_metadata?.sholit_role;

    if (
      typeof id !== "string"
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
      || !STAFF_ROLES.includes(role)
    ) {
      return null;
    }

    return { id, role };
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
