"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "./session";
import AdminTheme from "./admin-theme";
import type { StaffRole } from "./session-verification";

const pageTitles: Record<string, string> = {
  "/admin": "Dashboard",
  "/admin/crm": "CRM",
  "/admin/projects": "Project management",
  "/admin/ai": "AI Intelligence",
  "/admin/audit": "Audit Logs",
  "/admin/products": "Products",
  "/admin/content/projects": "Project content",
  "/admin/content/insights": "Blog & Insights",
  "/admin/content/careers": "Careers",
  "/admin/applications": "Applications",
  "/admin/account": "Settings & Account",
  "/admin/staff": "Users & support",
  "/admin/email": "Email",
  "/admin/site-content": "Site content",
};

const roleLabels: Record<StaffRole, string> = {
  super_admin: "Super administrator",
  admin: "Administrator",
  support_manager: "Support manager",
  content_editor: "Content editor",
  hr_manager: "HR manager",
  employee: "Employee",
};

export default function AdminHeader({
  name,
  email,
  role,
}: {
  name: string;
  email: string | null;
  role: StaffRole;
}) {
  const pathname = usePathname();

  const title = pageTitles[pathname] ?? (pathname.startsWith("/admin/staff/") ? "User details" : "Administration");

  return (
    <header className="sholit-admin-header">
      <div className="sholit-admin-header-title">
        <nav
          className="sholit-admin-breadcrumb"
          aria-label="Breadcrumb"
        >
          <Link href="/admin">Administration</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{title}</span>
        </nav>

        <p className="sholit-admin-page-title">
          {title}
        </p>
      </div>

      <div className="sholit-admin-header-actions">
        <AdminTheme />
        <Link className="sholit-admin-profile" href="/admin/account" title="My account">
          <span
            className="sholit-admin-avatar"
            aria-hidden="true"
          >
            {name.slice(0, 1).toUpperCase() || "S"}
          </span>

          <div className="sholit-admin-profile-info">
            <strong>{email ?? name}</strong>
            <small>{roleLabels[role]}</small>
          </div>
        </Link>

        <form action={signOut}>
          <button
            type="submit"
            className="sholit-admin-signout"
            aria-label="Sign out of administration"
          >
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}
