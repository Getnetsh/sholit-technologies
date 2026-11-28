import type { Metadata } from "next";

import Link from "next/link";
import { redirect } from "next/navigation";

import { loadAuditEvents } from "./audit-client";

import AuditTable from "./audit-table";

import {
  CATEGORIES,
  OUTCOMES,
  ACTIONS,
  ENTITIES,
  ROLES,
  normalizeFilters,
  auditQuery,
} from "./audit-validation";

import type { RawFilters } from "./audit-validation";

import "./audit.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Audit History | Sholit Technologies",
  robots: { index: false, follow: false },
};

function label(value: string) {
  return value.replaceAll("_", " ");
}

function FilterSelect({
  name, title, values, selected,
}: {
  name: string;
  title: string;
  values: readonly string[];
  selected?: string;
}) {
  return (
    <label>
      {title}
      <select name={name} defaultValue={selected ?? ""}>
        <option value="">All</option>
        {values.map(value => (
          <option value={value} key={value}>
            {label(value)}
          </option>
        ))}
      </select>
    </label>
  );
}

export default async function AuditHistoryPage({
  searchParams,
}: {
  searchParams: Promise<RawFilters>;
}) {
  const filters = normalizeFilters(await searchParams);

  const result = await loadAuditEvents(filters);

  if (result.status === "unauthenticated") {
    redirect("/admin");
  }

  function href(page: number) {
    return "/admin/audit?" + auditQuery({
      ...filters,
      page,
    });
  }

  return (
    <main className="sholit-audit">
      <header className="audit-heading">
        <div>
          <p className="audit-eyebrow">Governance and security</p>
          <h1>Audit History</h1>
          <p className="audit-muted">
            Monitor recorded business operations and administrative access.
          </p>
        </div>
        <Link className="audit-button" href="/admin">
          Back to dashboard
        </Link>
      </header>

      {result.status !== "success" ? (
        <section className="audit-panel" role="alert">
          <h2>Audit history unavailable</h2>
          <p>{result.message}</p>
          <Link className="audit-button" href="/admin/audit">
            Reset filters and retry
          </Link>
        </section>
      ) : (
        <>
          <section className="audit-metrics" aria-label="Audit summary">
            {[
              ["Matching events", result.data.total],
              ["Successes on this page",
                result.data.items.filter(e => e.outcome === "success").length],
              ["Failures on this page",
                result.data.items.filter(e => e.outcome === "failure").length],
              ["Denials on this page",
                result.data.items.filter(e => e.outcome === "denied").length],
            ].map(([title, amount]) => (
              <article className="audit-metric" key={title}>
                <span>{title}</span>
                <strong>{amount}</strong>
              </article>
            ))}
          </section>

          <section className="audit-panel">
            <h2>Filter audit events</h2>

            <form
              method="get"
              action="/admin/audit"
              className="audit-filters"
            >
              <FilterSelect
                name="category"
                title="Category"
                values={CATEGORIES}
                selected={filters.category}
              />

              <FilterSelect
                name="outcome"
                title="Outcome"
                values={OUTCOMES}
                selected={filters.outcome}
              />

              <FilterSelect
                name="action"
                title="Action"
                values={ACTIONS}
                selected={filters.action}
              />

              <FilterSelect
                name="entity_type"
                title="Resource type"
                values={ENTITIES}
                selected={filters.entity_type}
              />

              <FilterSelect
                name="actor_role"
                title="Actor role"
                values={ROLES}
                selected={filters.actor_role}
              />

              <label>
                Actor UUID
                <input
                  name="actor_id"
                  maxLength={36}
                  defaultValue={filters.actor_id ?? ""}
                />
              </label>

              <label>
                Resource UUID
                <input
                  name="entity_id"
                  maxLength={36}
                  defaultValue={filters.entity_id ?? ""}
                />
              </label>

              <label>
                Request UUID
                <input
                  name="request_id"
                  maxLength={36}
                  defaultValue={filters.request_id ?? ""}
                />
              </label>

              <label>
                From date (UTC, inclusive)
                <input
                  type="date"
                  name="start"
                  defaultValue={filters.start?.slice(0, 10) ?? ""}
                />
              </label>

              <label>
                Until date (UTC, exclusive)
                <input
                  type="date"
                  name="end"
                  defaultValue={filters.end?.slice(0, 10) ?? ""}
                />
              </label>

              <label>
                Records per page
                <select
                  name="page_size"
                  defaultValue={filters.page_size}
                >
                  {[25, 50, 100].map(size => (
                    <option key={size} value={size}>{size}</option>
                  ))}
                </select>
              </label>

              <div className="audit-filter-actions">
                <button className="audit-primary" type="submit">
                  Apply filters
                </button>
                <Link className="audit-button" href="/admin/audit">
                  Reset
                </Link>
              </div>
            </form>
          </section>

          <AuditTable events={result.data.items} />

          <section className="audit-pagination">
            <p className="audit-muted">
              Page {result.data.page} | {result.data.items.length}
              {" "}displayed | {result.data.total} matching
            </p>

            <div className="audit-filter-actions">
              {filters.page > 1 && (
                <Link
                  className="audit-button"
                  href={href(filters.page - 1)}
                  prefetch={false}
                >
                  Previous
                </Link>
              )}

              {result.data.has_next_page && filters.page < 10000 && (
                <Link
                  className="audit-button"
                  href={href(filters.page + 1)}
                  prefetch={false}
                >
                  Next
                </Link>
              )}
            </div>
          </section>

          <p className="audit-muted">
            New events may arrive between page requests.
            Viewing audit records also creates administrative audit events.
          </p>
        </>
      )}
    </main>
  );
}
