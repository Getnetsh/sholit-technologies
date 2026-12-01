import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { HomeIcon } from "../../home-icon";

import {
  loadCRMSummary,
  loadLeads,
} from "./crm-client";

import {
  LEAD_STATUSES,
  STATUS_LABELS,
} from "./crm-types";

import CRMBoard from "./crm-board";
import CRMAnalytics from "./crm-analytics";
import CRMFilterForm from "./crm-filter-form";

import {
  normalizeCRMFilters,
  buildLeadFilters,
  filterQuery,
  stageIsVisible,
  hasActiveFilters,
} from "./crm-filters";

import type {
  CRMSearchParams,
} from "./crm-filters";
import CRMCreateLead from "./crm-create-lead";

import type {
  CRMPage as LeadPage,
  CRMResult,
  Lead,
  LeadStatus,
} from "./crm-types";

import "./crm.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "CRM | Sholit Technologies",
  robots: {
    index: false,
    follow: false,
  },
};

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en").format(value);
}

export default async function CRMPage({
  searchParams,
}: {
  searchParams: Promise<CRMSearchParams>;
}) {
  const filters = normalizeCRMFilters(
    await searchParams,
  );

  const activeFilters = hasActiveFilters(filters);
  const [summary, leads] = await Promise.all([
    loadCRMSummary(),
    loadLeads(
      buildLeadFilters(filters, 1, 25),
    ),
  ]);

  if (
    summary.status === "unauthenticated"
    || leads.status === "unauthenticated"
  ) {
    redirect("/admin");
  }

  if (
    summary.status === "forbidden"
    || leads.status === "forbidden"
  ) {
    return (
      <section className="sholit-admin-page sholit-crm">
        <div className="crm-empty-panel" role="alert">
          <h1>Access restricted</h1>
          <p>
            Your account does not have permission
            to access the CRM.
          </p>
          <Link href="/admin">
            Return to dashboard
          </Link>
        </div>
      </section>
    );
  }

  if (
    summary.status !== "success"
    || leads.status !== "success"
  ) {
    return (
      <section className="sholit-admin-page sholit-crm">
        <div className="crm-empty-panel" role="alert">
          <h1>CRM temporarily unavailable</h1>
          <p>
            Business information could not be loaded.
            Please try again.
          </p>
          <Link href="/admin/crm">
            Retry
          </Link>
        </div>
      </section>
    );
  }

  const data = summary.data;
  const records = leads.data;

  if (
    !data.pipeline
    || !Array.isArray(records.items)
    || !LEAD_STATUSES.every(
      (status) =>
        Number.isSafeInteger(data.pipeline[status])
        && data.pipeline[status] >= 0,
    )
  ) {
    return (
      <section className="sholit-admin-page sholit-crm">
        <div className="crm-empty-panel" role="alert">
          <h1>CRM response unavailable</h1>
          <p>
            The service returned an unexpected response.
          </p>
        </div>
      </section>
    );
  }

  const stageResults = await Promise.all(
    LEAD_STATUSES
      .filter((status) =>
        stageIsVisible(status, filters),
      )
      .map(async (status) => [
        status,
        await loadLeads(
          buildLeadFilters(
            filters,
            1,
            20,
            status,
          ),
        ),
      ] as const),
  );

  const initialStages = Object.fromEntries(
    stageResults,
  ) as Record<
    LeadStatus,
    CRMResult<LeadPage<Lead>>
  >;

  const metrics = [
    {
      label: "Total leads",
      value: formatNumber(data.total_leads),
      description: "All business opportunities",
      icon: "growth",
    },
    {
      label: "Open opportunities",
      value: formatNumber(data.open_leads),
      description: "Active sales pipeline",
      icon: "layers",
    },
    {
      label: "Total customers",
      value: formatNumber(data.total_customers),
      description: "Customer records",
      icon: "team",
    },
    {
      label: "Won opportunities",
      value: formatNumber(data.won_leads),
      description: "Successful conversions",
      icon: "shield",
    },
    {
      label: "Overdue follow-ups",
      value: formatNumber(data.overdue_follow_ups),
      description: "Requires attention",
      icon: "clock",
    },
    {
      label: "Conversion rate",
      value: `${data.conversion_rate.toFixed(2)}%`,
      description: "Won leads / total leads",
      icon: "grid",
    },
  ];

  return (
    <section className="sholit-admin-page sholit-crm">
      <header className="sholit-admin-page-heading crm-page-heading">
        <div>
          <span className="sholit-admin-eyebrow crm-eyebrow">
            Business management
          </span>
          <h1>Customer relationships</h1>
          <p>
            Manage business opportunities,
            customers and sales activities.
          </p>
        </div>

        <div className="crm-heading-actions">
          <CRMCreateLead />

          <Link
            href="/admin"
            className="crm-secondary-button"
          >
            Back to dashboard
          </Link>
        </div>
      </header>

      <div className="sholit-admin-stat-grid crm-metrics">
        {metrics.map((metric) => (
          <article
            className="sholit-admin-stat crm-metric"
            key={metric.label}
          >
            <div className="crm-metric-heading">
              <span>{metric.label}</span>
              <span className="sholit-metric-icon blue" aria-hidden="true">
                <HomeIcon name={metric.icon} />
              </span>
            </div>
            <strong>{metric.value}</strong>
            <small>{metric.description}</small>
          </article>
        ))}
      </div>

      <CRMAnalytics summary={data} />

      <CRMFilterForm
        key={filterQuery(filters)}
        initial={filters}
      />

      {activeFilters && (
        <p className="crm-data-caption" role="status">
          {formatNumber(records.total)} matching opportunities.
          Dashboard totals remain database-wide.
        </p>
      )}

      <CRMBoard
        key={data.generated_at + filterQuery(filters)}
        initial={initialStages}
        summary={data}
        filters={filters}
      />

      <section className="crm-panel">
        <div className="crm-panel-heading">
          <div>
            <h2>Recent opportunities</h2>
            <p>
              {formatNumber(records.total)}
              {" "}total leads
            </p>
          </div>
        </div>

        {records.items.length === 0 ? (
          <div className="crm-empty-panel">
            <h3>
              {activeFilters
                ? "No matching opportunities"
                : "No opportunities yet"}
            </h3>
            <p>
              {activeFilters
                ? "Try changing or clearing the filters."
                : "New website inquiries will appear here automatically."}
            </p>
          </div>
        ) : (
          <div className="crm-table-wrapper">
            <table className="crm-table">
              <thead>
                <tr>
                  <th scope="col">Opportunity</th>
                  <th scope="col">Status</th>
                  <th scope="col">Priority</th>
                  <th scope="col">Assignment</th>
                </tr>
              </thead>
              <tbody>
                {records.items.map((lead) => (
                  <tr key={lead.id}>
                    <td>{lead.title}</td>
                    <td>
                      <span
                        className="crm-status-label"
                        data-status={lead.status}
                      >
                        {STATUS_LABELS[lead.status]}
                      </span>
                    </td>
                    <td className="crm-priority">
                      {lead.priority}
                    </td>
                    <td>
                      {lead.assigned_to
                        ? "Assigned"
                        : "Unassigned"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {records.has_next_page && (
          <p className="crm-data-caption">
            Showing the latest 25 opportunities.
          </p>
        )}
      </section>

      <p className="crm-data-caption">
        Live business data ? Snapshot:{" "}
        {new Date(data.generated_at).toLocaleString(
          "en-GB",
          { timeZone: "UTC" },
        )}{" "}
        UTC
      </p>
    </section>
  );
}
