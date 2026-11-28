import { cookies } from "next/headers";
import type { ReactNode } from "react";
import AdminSidebar from "./admin-sidebar";
import AdminHeader from "./admin-header";
import "./admin.css";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const signedIn = Boolean(
    (await cookies()).get("sholit_admin_session")?.value
  );

  if (!signedIn) {
    return (
      <div className="admin-frame">
        <div className="admin-workspace">{children}</div>
      </div>
    );
  }

  return (
    <div className="admin-frame sholit-admin-shell">
      <AdminSidebar />

      <div className="admin-workspace sholit-admin-workspace">
        <AdminHeader />

        <div className="sholit-admin-content">
          {children}
        </div>
      </div>
    </div>
  );
}
