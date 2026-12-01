"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { HomeIcon } from "../home-icon";
import BrandMark from "../brand-mark";

const navigation = [
  {
    label: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: "grid" },
    ],
  },
  {
    label: "Business",
    items: [
      { href: "/admin#admin-inquiries", label: "Inquiries", icon: "mail" },
      { href: "/admin/crm", label: "CRM", icon: "growth" },
      { href: "/admin/projects", label: "Project management", icon: "layers" },
      { href: "/admin/ai", label: "AI Intelligence", icon: "bulb" },
      { href: "/admin/audit", label: "Audit Logs", icon: "shield" },
      { href: "/admin/products", label: "Products", icon: "layers" },
    ],
  },
  {
    label: "Content & Recruitment",
    items: [
      { href: "/admin/content/projects", label: "Project content", icon: "grid" },
      { href: "/admin/content/insights", label: "Blog & Insights", icon: "book" },
      { href: "/admin/content/careers", label: "Careers", icon: "team" },
      { href: "/admin/applications", label: "Applications", icon: "calendar" },
    ],
  },
  {
    label: "Administration",
    items: [
      { href: "/admin/site-content", label: "Site content", icon: "book" },
      { href: "/admin/staff", label: "Users & support", icon: "team" },
      { href: "/admin/email", label: "Email", icon: "mail" },
      { href: "/admin/account", label: "Settings", icon: "settings" },
    ],
  },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside className={`sholit-admin-sidebar${collapsed ? " is-collapsed" : ""}`}>
      <Link
        href="/admin"
        className="sholit-admin-brand"
        aria-label="Sholit Technologies administration home"
      >
        <BrandMark className="sholit-admin-logo" />
        <span className="sholit-admin-brand-copy">
          <strong>Sholit</strong>
          <small>Technologies PLC</small>
          <small className="sholit-admin-brand-tagline">
            Engineering the Digital Future.
          </small>
        </span>
      </Link>

      <button
        type="button"
        className="sholit-sidebar-collapse"
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        aria-expanded={!collapsed}
        aria-controls="sholit-admin-navigation"
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        onClick={() => setCollapsed((value) => !value)}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M9 4v16" />
          {collapsed
            ? <path d="m13 9 3 3-3 3" />
            : <path d="m16 9-3 3 3 3" />}
        </svg>
      </button>

      <button
        type="button"
        className="sholit-admin-menu-toggle"
        aria-expanded={expanded}
        aria-controls="sholit-admin-navigation"
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? "Close menu" : "Open menu"}
      </button>

      <nav
        id="sholit-admin-navigation"
        aria-label="Administration navigation"
        className={expanded ? "is-expanded" : ""}
      >
        {navigation.map((group) => (
          <section
            className="sholit-admin-nav-group"
            key={group.label}
          >
            <p className="sholit-admin-nav-label">
              {group.label}
            </p>

            {group.items.map((item) => {
              const active = !item.href.includes("#") &&
                pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  aria-label={item.label}
                  className={`sholit-admin-nav-link${active ? " is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setExpanded(false)}
                >
                  <HomeIcon name={item.icon} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </section>
        ))}

        <div className="sholit-admin-sidebar-footer">
          <Link
            href="/"
            aria-label="View public website"
            title="View public website"
            className="sholit-admin-nav-link"
          >
            <span className="sholit-website-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24"
                fill="none" stroke="currentColor" strokeWidth="1.7">
                <circle cx="12" cy="12" r="9" />
                <ellipse cx="12" cy="12" rx="4" ry="9" />
                <path d="M3 12h18" />
              </svg>
            </span>
            <span className="sholit-website-label">View public website</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      </nav>
    </aside>
  );
}
