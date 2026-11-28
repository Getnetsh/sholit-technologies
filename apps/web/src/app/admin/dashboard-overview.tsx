import Link from "next/link";
import { HomeIcon } from "../home-icon";
import type { AnalyticsResult } from "./analytics-client";
import AnalyticsChart from "./analytics-chart";
import AnalyticsRefresh from "./analytics-refresh";

type DashboardOverviewProps = {
  serviceCount: number;
  analytics: AnalyticsResult;
};

const quickActions = [
  {
    label: "Manage projects",
    description: "Manage public project content",
    href: "/admin/content/projects",
    icon: "layers",
  },
  {
    label: "Publish content",
    description: "Manage blog and insights",
    href: "/admin/content/insights",
    icon: "book",
  },
  {
    label: "Manage careers",
    description: "Publish job opportunities",
    href: "/admin/content/careers",
    icon: "team",
  },
  {
    label: "Review applications",
    description: "Review received applications",
    href: "/admin/applications",
    icon: "calendar",
  },
];

export default function DashboardOverview({
  serviceCount,
  analytics,
}: DashboardOverviewProps) {
  const totals =
    analytics.status === "success"
      ? analytics.data.totals
      : null;

  const metrics = [
    {
      label: "Total inquiries",
      value: totals?.inquiries,
      description: "All contact and project inquiries",
      icon: "mail",
      color: "blue",
    },
    {
      label: "Project requests",
      value: totals?.project_requests,
      description: "All received project requests",
      icon: "layers",
      color: "orange",
    },
    {
      label: "Contact messages",
      value: totals?.contact_messages,
      description: "All received contact messages",
      icon: "mail",
      color: "cyan",
    },
    {
      label: "Job applications",
      value: totals?.job_applications,
      description: "All received applications",
      icon: "team",
      color: "blue",
    },
    {
      label: "Published projects",
      value: totals?.published_projects,
      description: "Published database entries",
      icon: "layers",
      color: "green",
    },
    {
      label: "Published articles",
      value: totals?.published_articles,
      description: "Published database articles",
      icon: "book",
      color: "cyan",
    },
    {
      label: "Active vacancies",
      value: totals?.active_vacancies,
      description: "Published career opportunities",
      icon: "calendar",
      color: "orange",
    },
  ];

  return (
    <div className="sholit-dashboard-overview">
      <section
        className="sholit-dashboard-welcome"
        aria-labelledby="dashboard-welcome-title"
      >
        <div>
          <p className="sholit-dashboard-eyebrow">
            Sholit Administration
          </p>

          <h2 id="dashboard-welcome-title">
            Business overview
          </h2>

          <p>
            Monitor and manage your business operations
            from one workspace.
          </p>
        </div>

        <Link
          href="/admin#admin-inquiries"
          className="sholit-dashboard-primary-action"
        >
          View inquiries
        </Link>
      </section>

      <AnalyticsRefresh />

      <div className="sholit-analytics-status">
        {analytics.status === "success" ? (
          <>
            <span className="sholit-analytics-connected">
              <span aria-hidden="true" />
              Live database snapshot
            </span>

            <time dateTime={analytics.data.generated_at}>
              Updated:{" "}
              {new Intl.DateTimeFormat("en-GB", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "UTC",
              }).format(
                new Date(analytics.data.generated_at),
              )}{" "}
              UTC
            </time>
          </>
        ) : (
          <p role="status">
            {analytics.message}
          </p>
        )}
      </div>

      {analytics.status === "success" && (
        <section
          className="sholit-dashboard-metrics"
          aria-label="Database-wide business metrics"
        >
          {metrics.map((metric) => (
            <article
              className="sholit-dashboard-metric"
              key={metric.label}
            >
              <div className="sholit-dashboard-metric-header">
                <span>{metric.label}</span>

                <span
                  className={`sholit-metric-icon ${metric.color}`}
                  aria-hidden="true"
                >
                  <HomeIcon name={metric.icon} />
                </span>
              </div>

              <strong className="sholit-dashboard-metric-value">
                {metric.value?.toLocaleString("en-US") ?? "Unavailable"}
              </strong>

              <p>{metric.description}</p>
            </article>
          ))}

          <article className="sholit-dashboard-metric">
            <div className="sholit-dashboard-metric-header">
              <span>Service areas</span>

              <span
                className="sholit-metric-icon blue"
                aria-hidden="true"
              >
                <HomeIcon name="grid" />
              </span>
            </div>

            <strong className="sholit-dashboard-metric-value">
              {serviceCount.toLocaleString("en-US")}
            </strong>

            <p>Configured company service portfolio</p>
          </article>
        </section>
      )}

      {analytics.status === "success" && (
        <AnalyticsChart
          dailyActivity={analytics.data.daily_activity}
          monthlyActivity={analytics.data.monthly_activity}
        />
      )}

      <section
        className="sholit-dashboard-actions"
        aria-labelledby="dashboard-actions-title"
      >
        <h2 id="dashboard-actions-title">
          Quick actions
        </h2>

        <div className="sholit-dashboard-action-grid">
          {quickActions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="sholit-dashboard-action"
            >
              <span className="sholit-dashboard-action-icon">
                <HomeIcon name={action.icon} />
              </span>

              <span>
                <strong>{action.label}</strong>
                <small>{action.description}</small>
              </span>

              <span aria-hidden="true">&rarr;</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
