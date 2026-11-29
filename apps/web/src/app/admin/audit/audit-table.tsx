"use client";

import { useRef, useState } from "react";

import { inspectAuditEvent } from "./audit-actions";

import {
  buildAuditCsv,
} from "./audit-validation";

import type { AuditEvent } from "./audit-validation";

function display(value: string) {
  return value.replaceAll("_", " ");
}

export default function AuditTable({
  events,
}: {
  events: AuditEvent[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const version = useRef(0);

  const [detail, setDetail] = useState<AuditEvent | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function inspect(id: string) {
    const request = ++version.current;

    setDetail(null);
    setError("");
    setLoading(true);

    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
    }

    try {
      const result = await inspectAuditEvent(id);

      if (request !== version.current) return;

      if (result.status === "success") {
        setDetail(result.data);
      } else {
        setError(result.message);
      }
    } catch {
      if (request === version.current) {
        setError("Audit event is temporarily unavailable.");
      }
    } finally {
      if (request === version.current) {
        setLoading(false);
      }
    }
  }

  function exportPage() {
    const blob = new Blob(
      [buildAuditCsv(events)],
      { type: "text/csv;charset=utf-8" },
    );

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "sholit-audit-visible-page.csv";

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    window.setTimeout(
      () => URL.revokeObjectURL(url),
      1000,
    );
  }

  return (
    <section className="audit-panel">
      <div className="audit-table-heading">
        <div>
          <h2>Audit events</h2>
          <p className="audit-muted">
            Records are read-only and displayed in UTC.
          </p>
        </div>

        <button
          type="button"
          className="audit-button"
          disabled={!events.length}
          onClick={exportPage}
        >
          Export visible page CSV
        </button>
      </div>

      <p className="audit-muted">
        Exports contain only the displayed records. Handle audit
        files as confidential administrative information.
      </p>

      {!events.length ? (
        <div className="audit-empty">
          <h3>No matching audit events</h3>
          <p>Change your filters or check again after activity occurs.</p>
        </div>
      ) : (
        <div className="audit-table-scroll">
          <table className="audit-table">
            <thead>
              <tr>
                <th scope="col">Timestamp (UTC)</th>
                <th scope="col">Category</th>
                <th scope="col">Action</th>
                <th scope="col">Actor role</th>
                <th scope="col">Resource</th>
                <th scope="col">Outcome</th>
                <th scope="col">Details</th>
              </tr>
            </thead>
            <tbody>
              {events.map(event => (
                <tr key={event.id}>
                  <td>{event.created_at}</td>
                  <td>{display(event.category)}</td>
                  <td>{display(event.action)}</td>
                  <td>{display(event.actor_role)}</td>
                  <td>{display(event.entity_type)}</td>
                  <td>
                    <span
                      className="audit-outcome"
                      data-outcome={event.outcome}
                    >
                      {event.outcome}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="audit-button"
                      aria-label={`View audit event ${event.id}`}
                      onClick={() => inspect(event.id)}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <dialog
        ref={dialog}
        className="audit-dialog"
        aria-labelledby="audit-event-heading"
        onClose={() => {
          version.current += 1;
          setDetail(null);
          setLoading(false);
          setError("");
        }}
      >
        <div className="audit-table-heading">
          <h2 id="audit-event-heading">Audit event details</h2>
          <button
            type="button"
            className="audit-button"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>

        {loading && <p role="status">Loading event...</p>}

        {error && <p role="alert">{error}</p>}

        {detail && (
          <dl className="audit-details">
            {Object.entries(detail).map(([key, value]) => (
              <div key={key}>
                <dt>{display(key)}</dt>
                <dd>{value ?? "Not recorded"}</dd>
              </div>
            ))}
          </dl>
        )}
      </dialog>
    </section>
  );
}
