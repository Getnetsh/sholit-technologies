"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";

import {
  LEAD_STATUSES,
  LEAD_PRIORITIES,
  STATUS_LABELS,
} from "./crm-types";

import {
  normalizeCRMFilters,
  filterQuery,
} from "./crm-filters";

import type {
  CRMFilters,
  AssignmentFilter,
} from "./crm-filters";

import type {
  LeadStatus,
  LeadPriority,
} from "./crm-types";

export default function CRMFilterForm({
  initial,
}: {
  initial: CRMFilters;
}) {
  const router = useRouter();

  const [values, setValues] = useState(initial);

  function submit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    const normalized = normalizeCRMFilters({
      ...values,
    });

    router.push(
      "/admin/crm" + filterQuery(normalized),
      { scroll: false },
    );
  }

  function reset() {
    setValues(normalizeCRMFilters());

    router.push("/admin/crm", {
      scroll: false,
    });
  }

  return (
    <section className="crm-panel crm-filter-panel">
      <div className="crm-panel-heading">
        <div>
          <h2>Search and filter</h2>

          <p>
            Find opportunities across the CRM database.
          </p>
        </div>
      </div>

      <form
        className="crm-form crm-filter-form"
        onSubmit={submit}
      >
        <label className="crm-search-field">
          Search opportunities

          <input
            type="search"
            maxLength={160}
            value={values.search}
            placeholder="Opportunity, customer, email or company"
            onChange={(event) => {
              setValues({
                ...values,
                search: event.target.value,
              });
            }}
          />
        </label>

        <div className="crm-filter-grid">
          <label>
            Status

            <select
              value={values.status}
              onChange={(event) => {
                setValues({
                  ...values,
                  status: event.target.value as LeadStatus | "all",
                });
              }}
            >
              <option value="all">
                All statuses
              </option>

              {LEAD_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </label>

          <label>
            Priority

            <select
              value={values.priority}
              onChange={(event) => {
                setValues({
                  ...values,
                  priority: event.target.value as LeadPriority | "all",
                });
              }}
            >
              <option value="all">
                All priorities
              </option>

              {LEAD_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
          </label>

          <label>
            Assignment

            <select
              value={values.assignment}
              onChange={(event) => {
                setValues({
                  ...values,
                  assignment: event.target.value as AssignmentFilter,
                });
              }}
            >
              <option value="all">
                All assignments
              </option>

              <option value="assigned">
                Assigned
              </option>

              <option value="unassigned">
                Unassigned
              </option>
            </select>
          </label>
        </div>

        <div className="crm-form-buttons">
          <button
            type="submit"
            className="crm-primary-button"
          >
            Apply filters
          </button>

          <button
            type="button"
            className="crm-secondary-button"
            onClick={reset}
          >
            Clear filters
          </button>
        </div>
      </form>
    </section>
  );
}
