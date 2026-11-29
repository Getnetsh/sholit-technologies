import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getStaffSession } from "./session-verification";
import type { ReactNode } from "react";
import AdminSidebar from "./admin-sidebar";
import AdminHeader from "./admin-header";
import "./admin.css";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getStaffSession();
  const signedIn = Boolean(session);

  if (!signedIn) {
    return (
      <div className="admin-frame">
        <div className="admin-workspace">{children}</div>
      </div>
    );
  }

  // Someone signed in with a temporary password may only choose their own password.
  const path = (await headers()).get("x-sholit-pathname") ?? "";
  if (session?.mustChangePassword && path !== "/admin/account") {
    redirect("/admin/account?first=1");
  }

  return (
    <div className="admin-frame sholit-admin-shell">
      <AdminSidebar />

      <div className="admin-workspace sholit-admin-workspace">
        <AdminHeader name={session?.name ?? session?.email ?? "Staff Workspace"} />

        <div className="sholit-admin-content">
          {children}
        </div>
      </div>
    </div>
  );
}
