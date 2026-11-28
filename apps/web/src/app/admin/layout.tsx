import { cookies } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { HomeIcon } from "../home-icon";

const links = [
  ["/admin", "Dashboard", "grid"],
  ["/admin/products", "Products", "layers"],
  ["/admin/content/projects", "Projects", "layers"],
  ["/admin/content/insights", "Blog", "book"],
  ["/admin/content/careers", "Careers", "team"],
  ["/admin/applications", "Applications", "calendar"],
  ["/admin#admin-inquiries", "Inquiries", "mail"],
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const signedIn = Boolean((await cookies()).get("sholit_admin_session")?.value);
  return (
    <div className={signedIn ? "admin-frame admin-frame-signed-in" : "admin-frame"}>
      {signedIn && <aside className="admin-sidebar">
        <nav aria-label="Administration">
          {links.map(([href, label, icon]) => <Link key={href} href={href}><HomeIcon name={icon} />{label}</Link>)}
        </nav>
      </aside>}
      <div className="admin-workspace">{children}</div>
    </div>
  );
}
