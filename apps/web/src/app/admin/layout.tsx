import { cookies } from "next/headers";
import type { ReactNode } from "react";
import AdminSidebar from "./admin-sidebar";
import AdminHeader from "./admin-header";
import "./admin.css";

const links = [
  ["/admin", "Dashboard", "grid"],
  ["/admin/products", "Products", "layers"],
  ["/admin/content/projects", "Projects", "layers"],
  ["/admin/content/insights", "Blog", "book"],
  ["/admin/content/careers", "Careers", "team"],
  ["/admin/applications", "Applications", "calendar"],
  ["/admin#admin-inquiries", "Inquiries", "mail"],
];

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
