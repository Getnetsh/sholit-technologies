"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "./session";
import AdminTheme from "./admin-theme";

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
};

export default function AdminHeader() {
  const pathname = usePathname();

  const title = pageTitles[pathname] ?? "Administration";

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
        <div className="sholit-admin-profile">
          <span
            className="sholit-admin-avatar"
            aria-hidden="true"
          >
            S
          </span>

          <div className="sholit-admin-profile-info">
            <strong>Staff Workspace</strong>
            <small>Sholit Technologies</small>
          </div>
        </div>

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
