import type { Metadata } from "next";

import Link from "next/link";
import { redirect } from "next/navigation";

import { loadMetrics, loadUsage } from "./ai-client";
import AIWorkspace from "./ai-workspace";

import "./ai.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "AI Intelligence | Sholit Technologies",
  robots: { index: false, follow: false },
};

export default async function AIPage() {

  const [metrics, usage] = await Promise.all([
    loadMetrics(),
    loadUsage(),
  ]);

  if (
    metrics.status === "unauthenticated"
    || usage.status === "unauthenticated"
  ) {
    redirect("/admin");
  }

  if (metrics.status !== "success") {
    return (
      <main className="sholit-ai">
        <h1>AI Intelligence Center</h1>
        <section className="ai-panel" role="alert">
          <p>{metrics.message}</p>
          <Link href="/admin">Back to dashboard</Link>
        </section>
      </main>
    );
  }

  const m = metrics.data;

  const cards = [
    ["Customers", m.total_customers],
    ["Sales opportunities", m.total_leads],
    ["Conversion rate", `${m.conversion_rate}%`],
    ["Overdue follow-ups", m.overdue_follow_ups],
    ["Active projects", m.active_projects],
    ["Task completion", `${m.completion_rate}%`],
    ["Overdue tasks", m.overdue_tasks],
    ["Blocked tasks", m.blocked_tasks],
  ];

  return (
    <main className="sholit-ai">

      <header className="ai-heading">

        <div>
          <p className="ai-eyebrow">Business intelligence</p>
          <h1>AI Intelligence Center</h1>
          <p className="ai-muted">
            Operational analysis and AI-assisted recommendations.
          </p>
        </div>

        <Link className="ai-button" href="/admin">
          Back to dashboard
        </Link>

      </header>

      <section className="ai-metrics">

        {cards.map(([label, amount]) => (
          <article className="ai-metric" key={label}>
            <span>{label}</span>
            <strong>{amount}</strong>
          </article>
        ))}

      </section>

      <p className="ai-muted">
        Database snapshot: {m.generated_at} (UTC)
      </p>

      <AIWorkspace />

      <section className="ai-panel">

        <h2>AI provider usage</h2>

        <p className="ai-muted">
          Counters apply to the current backend process.
          They reset after restart and do not represent invoices.
        </p>

        {usage.status === "success" ? (
          <>
            <div className="ai-metrics">

              {[
                ["Generation attempts",
                  usage.data.generation_attempts],
                ["Successful generations",
                  usage.data.successful_generations],
                ["Reported input tokens",
                  usage.data.input_tokens],
                ["Reported output tokens",
                  usage.data.output_tokens],
              ].map(([label, amount]) => (

                <article className="ai-metric" key={label}>
                  <span>{label}</span>
                  <strong>{amount}</strong>
                </article>

              ))}

            </div>

            <h3>Generation status</h3>

            {Object.entries(usage.data.status_counts).length
              === 0 && (
                <p>No generation attempts recorded.</p>
              )}

            {Object.entries(usage.data.status_counts).map(
              ([status, amount]) => (
                <div className="ai-usage-row" key={status}>
                  <span>{status.replaceAll("_", " ")}</span>
                  <strong>{amount}</strong>
                </div>
              ),
            )}

            <p className="ai-muted">
              Process started: {usage.data.started_at}
            </p>
          </>
        ) : (
          <p role="alert">{usage.message}</p>
        )}

      </section>

    </main>
  );
}
