"use client";

import { useId, useState } from "react";
import type { AnalyticsActivity } from "./analytics-client";

type Metric =
  | "inquiries"
  | "contact_messages"
  | "project_requests"
  | "job_applications";

type Period = "daily" | "monthly";

type AnalyticsChartProps = {
  dailyActivity: AnalyticsActivity[];
  monthlyActivity: AnalyticsActivity[];
};

const metrics: { key: Metric; label: string }[] = [
  { key: "inquiries", label: "Total inquiries" },
  { key: "contact_messages", label: "Contact messages" },
  { key: "project_requests", label: "Project requests" },
  { key: "job_applications", label: "Job applications" },
];

export default function AnalyticsChart({
  dailyActivity,
  monthlyActivity,
}: AnalyticsChartProps) {
  const chartId = useId();

  const [period, setPeriod] = useState<Period>("daily");
  const [metric, setMetric] = useState<Metric>("inquiries");
  const [selected, setSelected] = useState<string | null>(null);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const availableData =
    period === "daily" ? dailyActivity : monthlyActivity;

  const dateKey = (value: string) =>
    period === "monthly" ? value.slice(0, 7) : value;

  const earliest = dateKey(availableData[0]?.period ?? "");
  const latest = dateKey(
    availableData[availableData.length - 1]?.period ?? "",
  );

  const from = startDate || earliest;
  const to = endDate || latest;

  const invalidRange =
    from > to || from < earliest || to > latest;

  const data = invalidRange
    ? []
    : availableData.filter((item) => {
        const key = dateKey(item.period);
        return key >= from && key <= to;
      });

  const label =
    metrics.find((item) => item.key === metric)?.label ??
    "Total inquiries";

  const total = data.reduce(
    (sum, item) => sum + item[metric],
    0,
  );

  const maxValue = Math.max(
    1,
    ...data.map((item) => item[metric]),
  );

  const scaleMax = Math.ceil(maxValue / 4) * 4;

  const width = 720;
  const height = 260;
  const left = 54;
  const right = 18;
  const top = 20;
  const bottom = 38;

  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;

  const slot = plotWidth / Math.max(data.length, 1);
  const barWidth = Math.min(36, slot * 0.65);

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    ...(period === "daily"
      ? { day: "numeric", month: "short" }
      : { month: "short", year: "2-digit" }),
  });

  function formatPeriod(value: string) {
    return formatter.format(
      new Date(`${value}T00:00:00Z`),
    );
  }

  const active =
    data.find((item) => item.period === selected);

  function changePeriod(value: Period) {
    setPeriod(value);
    setStartDate("");
    setEndDate("");
    setSelected(null);
  }

  function resetFilters() {
    setPeriod("daily");
    setMetric("inquiries");
    setStartDate("");
    setEndDate("");
    setSelected(null);
  }

  function exportCsv() {
    if (invalidRange || data.length === 0) {
      return;
    }

    const rows = [
      "period_utc,inquiries,contact_messages,project_requests,job_applications",
      ...data.map((item) =>
        [
          item.period,
          item.inquiries,
          item.contact_messages,
          item.project_requests,
          item.job_applications,
        ].join(","),
      ),
    ];

    const blob = new Blob(
      [rows.join("\\r\\n") + "\\r\\n"],
      { type: "text/csv;charset=utf-8;" },
    );

    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = objectUrl;
    link.download =
      `sholit-analytics-${period}-${from}-${to}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(
      () => URL.revokeObjectURL(objectUrl),
      1000,
    );
  }

  return (
    <section
      className="sholit-analytics-chart"
      aria-labelledby={`${chartId}-heading`}
    >
      <div className="sholit-chart-heading">
        <div>
          <h2 id={`${chartId}-heading`}>Business activity</h2>
          <p>Database reporting in UTC</p>
        </div>

        <div
          className="sholit-chart-periods"
          aria-label="Reporting period"
        >
          <button
            type="button"
            aria-pressed={period === "daily"}
            onClick={() => changePeriod("daily")}
          >
            30 days
          </button>

          <button
            type="button"
            aria-pressed={period === "monthly"}
            onClick={() => changePeriod("monthly")}
          >
            12 months
          </button>
        </div>
      </div>

      <div className="sholit-chart-date-filters">
        <label>
          {period === "daily" ? "From date" : "From month"}

          <input
            type={period === "daily" ? "date" : "month"}
            value={from}
            min={earliest}
            max={latest}
            onChange={(event) => {
              setStartDate(event.target.value);
              setSelected(null);
            }}
          />
        </label>

        <label>
          {period === "daily" ? "To date" : "To month"}

          <input
            type={period === "daily" ? "date" : "month"}
            value={to}
            min={earliest}
            max={latest}
            onChange={(event) => {
              setEndDate(event.target.value);
              setSelected(null);
            }}
          />
        </label>

        <button
          type="button"
          className="sholit-chart-reset"
          onClick={resetFilters}
        >
          Reset filters
        </button>

        <button
          type="button"
          className="sholit-chart-export"
          onClick={exportCsv}
          disabled={invalidRange || data.length === 0}
        >
          Export CSV
        </button>
      </div>

      <p className="sholit-chart-range-info">
        Available reporting periods: {earliest} to {latest}
        {" "} (UTC)
      </p>

      {invalidRange && (
        <p className="sholit-chart-range-error" role="alert">
          Select a valid range within the available reporting periods.
        </p>
      )}

      <div className="sholit-chart-toolbar">
        <div className="sholit-chart-total">
          <span>{label}</span>
          <strong>
            {invalidRange
              ? "Unavailable"
              : total.toLocaleString("en-US")}
          </strong>
          <small>
            {invalidRange
              ? "Invalid reporting range"
              : `${data.length} selected reporting periods`}
          </small>
        </div>

        <label className="sholit-chart-filter">
          Metric
          <select
            value={metric}
            onChange={(event) => {
              setMetric(event.target.value as Metric);
              setSelected(null);
            }}
          >
            {metrics.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="sholit-chart-selection" role="status">
        {active
          ? `${formatPeriod(active.period)}: ${active[metric].toLocaleString("en-US")}`
          : invalidRange
            ? "Correct the reporting range to view activity."
            : "Select a period in the chart to inspect its value."}
      </div>

      <div className="sholit-chart-canvas">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="group"
          aria-labelledby={`${chartId}-title`}
        >
          <title id={`${chartId}-title`}>
            {label} by {period === "daily" ? "day" : "month"}
          </title>

          {Array.from({ length: 5 }, (_, index) => {
            const value = scaleMax * (4 - index) / 4;
            const y = top + plotHeight * index / 4;

            return (
              <g key={index}>
                <line
                  x1={left}
                  x2={width - right}
                  y1={y}
                  y2={y}
                  className="sholit-chart-gridline"
                />

                <text
                  x={left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="sholit-chart-axis-label"
                >
                  {value.toLocaleString("en-US")}
                </text>
              </g>
            );
          })}

          {data.map((item, index) => {
            const x = left + slot * index + slot / 2;

            const barHeight =
              (item[metric] / scaleMax) * plotHeight;

            const y = top + plotHeight - barHeight;

            const showLabel =
              period === "monthly"
                ? index % 2 === 0 || index === data.length - 1
                : index % 7 === 0 || index === data.length - 1;

            return (
              <g key={item.period}>
                <rect
                  x={x - barWidth / 2}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx="3"
                  className={
                    selected === item.period
                      ? "sholit-chart-bar is-selected"
                      : "sholit-chart-bar"
                  }
                  aria-hidden="true"
                />

                <rect
                  x={left + slot * index}
                  y={top}
                  width={slot}
                  height={plotHeight}
                  fill="transparent"
                  className="sholit-chart-hit-area"
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected === item.period}
                  aria-label={`${formatPeriod(item.period)}: ${item[metric]}`}
                  onClick={() => setSelected(item.period)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" ||
                      event.key === " "
                    ) {
                      event.preventDefault();
                      setSelected(item.period);
                    }
                  }}
                />

                {showLabel && (
                  <text
                    x={x}
                    y={height - 12}
                    textAnchor="middle"
                    className="sholit-chart-axis-label"
                  >
                    {formatPeriod(item.period)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {!invalidRange && total === 0 && (
        <p className="sholit-chart-empty">
          No activity recorded for this reporting period.
        </p>
      )}

      <details className="sholit-chart-data">
        <summary>View chart data</summary>

        <div className="sholit-chart-table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Period (UTC)</th>
                <th scope="col">{label}</th>
              </tr>
            </thead>

            <tbody>
              {data.map((item) => (
                <tr key={item.period}>
                  <th scope="row">
                    {formatPeriod(item.period)}
                  </th>
                  <td>{item[metric].toLocaleString("en-US")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
