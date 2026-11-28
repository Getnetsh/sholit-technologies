import {
  LEAD_STATUSES,
  STATUS_LABELS,
} from "./crm-types";

import type { CRMSummary } from "./crm-types";

function percentage(value: number, total: number) {
  return total > 0 ? value / total * 100 : 0;
}

export default function CRMAnalytics({
  summary,
}: {
  summary: CRMSummary;
}) {
  const total = summary.total_leads;

  const indicators = [
    {
      label: "Lead conversion",
      value: summary.conversion_rate,
      available: total > 0,
      description: `${summary.won_leads} won of ${total} leads`,
    },
    {
      label: "Staff assignment",
      value: percentage(
        total - summary.unassigned_leads,
        total,
      ),
      available: total > 0,
      description: `${summary.unassigned_leads} unassigned leads`,
    },
    {
      label: "Open opportunities",
      value: percentage(summary.open_leads, total),
      available: total > 0,
      description: `${summary.open_leads} active opportunities`,
    },
    {
      label: "Overdue open opportunities",
      value: percentage(
        summary.overdue_follow_ups,
        summary.open_leads,
      ),
      available: summary.open_leads > 0,
      description: `${summary.overdue_follow_ups} overdue follow-ups`,
    },
  ];

  return (
    <section
      className="crm-panel crm-analytics"
      aria-label="CRM business analytics"
    >
      <div className="crm-panel-heading">
        <div>
          <h2>Business performance</h2>
          <p>
            Database-wide CRM metrics.
            Search filters do not change these totals.
          </p>
        </div>
      </div>

      <div className="crm-analytics-grid">
        {indicators.map((item) => (
          <article
            className="crm-analytics-indicator"
            key={item.label}
          >
            <span>{item.label}</span>

            <strong>
              {item.available
                ? `${item.value.toFixed(1)}%`
                : "No data"}
            </strong>

            <div
              className="crm-analytics-track"
              aria-hidden="true"
            >
              <span
                style={{
                  width: `${item.value}%`,
                }}
              />
            </div>

            <small>{item.description}</small>
          </article>
        ))}
      </div>

      <div className="crm-distribution">
        <h3>Pipeline distribution</h3>

        {total === 0 && (
          <p className="crm-data-caption">
            No opportunities available for analysis.
          </p>
        )}

        {LEAD_STATUSES.map((status) => {
          const count = summary.pipeline[status];
          const share = percentage(count, total);

          return (
            <div
              className="crm-distribution-row"
              data-status={status}
              key={status}
            >
              <span>{STATUS_LABELS[status]}</span>

              <div
                className="crm-analytics-track"
                aria-hidden="true"
              >
                <span style={{ width: `${share}%` }} />
              </div>

              <strong>
                {count} ({share.toFixed(1)}%)
              </strong>
            </div>
          );
        })}
      </div>

      <p className="crm-data-caption">
        Conversion: won leads divided by all leads.
        Overdue rate: overdue follow-ups divided by open leads.
      </p>
    </section>
  );
}
