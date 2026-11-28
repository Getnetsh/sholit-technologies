"use client";

import { useState, useRef } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";

import { analyzeAction } from "./ai-actions";

import type {
  Analysis,
  AnalysisKind,
} from "./ai-validation";

export default function AIWorkspace() {

  const router = useRouter();

  const busy = useRef(false);

  const [kind, setKind] =
    useState<AnalysisKind>("business");

  const [id, setId] = useState("");
  const [external, setExternal] = useState(false);
  const [pending, setPending] = useState(false);

  const [result, setResult] =
    useState<Analysis | null>(null);

  const [error, setError] = useState("");

  async function submit(
    event: FormEvent<HTMLFormElement>,
  ) {

    event.preventDefault();

    if (busy.current) return;

    busy.current = true;
    setPending(true);
    setError("");
    setResult(null);

    try {

      const response = await analyzeAction(
        kind, id.trim(), external,
      );

      if (response.status === "success") {

        setResult(response.data);
        router.refresh();

      } else {

        setError(response.message);
      }

    } catch {

      setError("Analysis request failed.");

    } finally {

      busy.current = false;
      setPending(false);
    }
  }

  return (
    <section className="ai-panel">

      <h2>Intelligence workspace</h2>

      <p className="ai-muted">
        Generate advisory recommendations without changing
        business records.
      </p>

      <form className="ai-form" onSubmit={submit}>

        <label>
          Analysis type
          <select
            value={kind}
            disabled={pending}
            onChange={event => {
              setKind(event.target.value as AnalysisKind);
              setResult(null);
              setError("");
              setId("");
              setExternal(false);
            }}
          >
            <option value="business">Business intelligence</option>
            <option value="lead">CRM opportunity analysis</option>
            <option value="project">Project planning</option>
          </select>
        </label>

        {kind !== "business" && (
          <label>
            {kind === "lead" ? "CRM lead UUID" : "Project UUID"}
            <input
              value={id}
              maxLength={36}
              required
              disabled={pending}
              onChange={event => {
                setId(event.target.value);
                setResult(null);
                setError("");
              }}
            />
          </label>
        )}

        <label className="ai-check">
          <input
            type="checkbox"
            checked={external}
            disabled={pending}
            onChange={event =>
              setExternal(event.target.checked)}
          />
          Request external AI analysis
        </label>

        <p className="ai-muted">
          External AI requires server permission and a configured
          provider. Only selected operational metadata is sent.
          External requests may incur charges.
        </p>

        <button
          type="submit"
          className="ai-primary"
          disabled={pending}
        >
          {pending ? "Analyzing..." : "Generate recommendations"}
        </button>

      </form>

      {error && <p role="alert">{error}</p>}

      {result && (
        <article className="ai-result" aria-live="polite">

          <div className="ai-heading">
            <h3>Analysis result</h3>

            <span className="ai-source">
              {result.source === "ai"
                ? "External AI"
                : "Local rules"}
            </span>
          </div>

          <p>
            Risk level: <strong data-risk={
              result.recommendation.risk
            }>{result.recommendation.risk}</strong>
          </p>

          <p>{result.recommendation.summary}</p>

          {result.metrics && (
            <p className="ai-muted">
              Snapshot: {result.metrics.generated_at}
            </p>
          )}

          {result.recommendation.suggested_priority && (
            <p>
              Suggested priority: {
                result.recommendation.suggested_priority
              }
            </p>
          )}

          {result.recommendation.qualification && (
            <p>
              Qualification: {
                result.recommendation.qualification
                  .replaceAll("_", " ")
              }
            </p>
          )}

          <h3>Recommended actions</h3>

          <ol>
            {result.recommendation.next_actions.map(
              (item, index) => <li key={index}>{item}</li>,
            )}
          </ol>

          {result.recommendation.suggested_tasks && (
            <>
              <h3>Suggested tasks</h3>
              <ol>
                {result.recommendation.suggested_tasks.map(
                  (item, index) => <li key={index}>{item}</li>,
                )}
              </ol>
            </>
          )}

          {result.recommendation.suggested_milestones && (
            <>
              <h3>Suggested milestones</h3>
              <ol>
                {result.recommendation.suggested_milestones.map(
                  (item, index) => <li key={index}>{item}</li>,
                )}
              </ol>
            </>
          )}

          <p className="ai-muted">
            Human review required. No records have been
            automatically updated.
          </p>

        </article>
      )}

    </section>
  );
}
