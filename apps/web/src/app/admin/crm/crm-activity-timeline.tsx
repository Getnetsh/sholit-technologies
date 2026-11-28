"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";

import {
  fetchCRMActivities,
  createActivityAction,
} from "./crm-actions";

import type {
  ActivityType,
  LeadActivity,
  CRMPage,
} from "./crm-types";

const ACTIVITY_TYPES: {
  value: ActivityType;
  label: string;
}[] = [
  { value: "note", label: "Note" },
  { value: "call", label: "Phone call" },
  { value: "email", label: "Email interaction" },
  { value: "meeting", label: "Meeting" },
  { value: "follow_up", label: "Follow-up" },
];

const ACTIVITY_LABELS: Record<string, string> = {
  note: "Staff note",
  call: "Phone call",
  email: "Email interaction",
  meeting: "Customer meeting",
  follow_up: "Follow-up recorded",
  created: "Opportunity created",
  title_changed: "Title changed",
  status_changed: "Pipeline status changed",
  priority_changed: "Priority changed",
  follow_up_changed: "Follow-up schedule changed",
  assignment_changed: "Staff assignment changed",
};

function formatActivityDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date) + " UTC";
}

export default function CRMActivityTimeline({
  leadId,
}: {
  leadId: string;
}) {
  const active = useRef(false);

  const [history, setHistory] =
    useState<CRMPage<LeadActivity> | null>(null);

  const [type, setType] =
    useState<ActivityType>("note");

  const [description, setDescription] =
    useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadHistory(page = 1) {
    if (active.current) return;

    active.current = true;
    setBusy(true);
    setError("");

    try {
      const result = await fetchCRMActivities(
        leadId,
        page,
      );

      if (result.status !== "success") {
        setError(result.message);
        return;
      }

      setHistory(result.data);
    } catch {
      setError("Activity history could not be loaded.");
    } finally {
      active.current = false;
      setBusy(false);
    }
  }

  async function submit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (active.current) return;

    const value = description.trim();

    setNotice("");
    setError("");

    if (!value || value.length > 5000) {
      setError(
        "Enter an activity description between 1 and 5000 characters.",
      );
      return;
    }

    active.current = true;
    setBusy(true);

    let saved = false;

    try {
      const result = await createActivityAction(
        leadId,
        {
          activity_type: type,
          description: value,
        },
      );

      if (result.status !== "success") {
        setError(
          result.status === "unavailable"
            ? "Activity creation could not be confirmed. Reload history before retrying."
            : result.message,
        );
        return;
      }

      saved = true;

      setDescription("");
      setType("note");

      setNotice("Activity recorded successfully.");

      const updated = await fetchCRMActivities(
        leadId,
        1,
      );

      if (updated.status === "success") {
        setHistory(updated.data);
      } else {
        setHistory(null);
        setError(
          "Activity saved, but history could not be refreshed.",
        );
      }
    } catch {
      if (saved) {
        setHistory(null);
      }

      setError(
        saved
          ? "Activity saved, but history could not be refreshed."
          : "Activity creation could not be confirmed. Reload history before retrying.",
      );
    } finally {
      active.current = false;
      setBusy(false);
    }
  }

  return (
    <section
      className="crm-activity-panel"
      aria-label="Customer activity"
    >
      <div className="crm-panel-heading">
        <div>
          <h3>Customer activity</h3>

          <p>
            Record interactions and review opportunity history.
          </p>
        </div>

        <button
          type="button"
          className="crm-secondary-button"
          disabled={busy}
          onClick={() => loadHistory(1)}
        >
          {history ? "Refresh history" : "Load history"}
        </button>
      </div>

      <form
        className="crm-form crm-activity-form"
        onSubmit={submit}
      >
        <fieldset disabled={busy}>
          <div
            className="crm-activity-types"
            aria-label="Activity type"
          >
            {ACTIVITY_TYPES.map((item) => (
              <button
                type="button"
                key={item.value}
                aria-pressed={type === item.value}
                onClick={() => setType(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <label>
            Activity description

            <textarea
              required
              maxLength={5000}
              rows={4}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
              }}
              placeholder="Describe the customer interaction..."
            />
          </label>

          <small className="crm-data-caption">
            {description.length} / 5000 characters
          </small>

          <button
            type="submit"
            className="crm-primary-button"
            disabled={busy || !description.trim()}
          >
            {busy ? "Processing..." : "Record activity"}
          </button>
        </fieldset>
      </form>

      {notice && (
        <p role="status" className="crm-form-success">
          {notice}
        </p>
      )}

      {error && (
        <p role="alert" className="crm-form-error">
          {error}
        </p>
      )}

      {busy && (
        <p role="status" className="crm-data-caption">
          Processing activity request...
        </p>
      )}

      {history && (
        <div className="crm-activity-history">
          <div className="crm-panel-heading">
            <h3>Activity history</h3>

            <span className="crm-data-caption">
              {history.total} activities
            </span>
          </div>

          {history.items.length === 0 ? (
            <div className="crm-column-empty">
              No activities recorded yet.
            </div>
          ) : (
            <ol className="crm-timeline">
              {history.items.map((activity) => (
                <li
                  key={activity.id}
                  className="crm-timeline-item"
                  data-activity={activity.activity_type}
                >
                  <span
                    className="crm-timeline-dot"
                    aria-hidden="true"
                  />

                  <article className="crm-timeline-card">
                    <div className="crm-timeline-heading">
                      <strong>
                        {ACTIVITY_LABELS[
                          activity.activity_type
                        ] || "Recorded activity"}
                      </strong>

                      <time dateTime={activity.created_at}>
                        {formatActivityDate(
                          activity.created_at,
                        )}
                      </time>
                    </div>

                    <p>{activity.description}</p>

                    <small>
                      {activity.actor_id
                        ? `Staff reference: ${activity.actor_id}`
                        : "System-generated activity"}
                    </small>
                  </article>
                </li>
              ))}
            </ol>
          )}

          <div className="crm-history-pagination">
            <button
              type="button"
              className="crm-secondary-button"
              disabled={busy || history.page <= 1}
              onClick={() => {
                loadHistory(history.page - 1);
              }}
            >
              Previous
            </button>

            <span className="crm-data-caption">
              Page {history.page}
            </span>

            <button
              type="button"
              className="crm-secondary-button"
              disabled={busy || !history.has_next_page}
              onClick={() => {
                loadHistory(history.page + 1);
              }}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
