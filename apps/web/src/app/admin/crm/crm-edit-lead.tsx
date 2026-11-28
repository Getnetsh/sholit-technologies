"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";

import { updateLeadAction } from "./crm-actions";

import {
  LEAD_PRIORITIES,
  LEAD_TRANSITIONS,
  STATUS_LABELS,
} from "./crm-types";

import type {
  Lead,
  LeadDetail,
  LeadPriority,
  LeadStatus,
  LeadUpdate,
} from "./crm-types";

function utcInputValue(value: string | null): string {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString().slice(0, 16);
}

export default function CRMEditLead({
  lead,
  onSaved,
}: {
  lead: LeadDetail;
  onSaved: (lead: Lead) => void;
}) {
  const router = useRouter();

  const saving = useRef(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const closed = (
    lead.status === "won"
    || lead.status === "lost"
  );

  const allowedStatuses: LeadStatus[] = [
    lead.status,
    ...LEAD_TRANSITIONS[lead.status],
    ...(closed ? ["new" as const] : []),
  ];

  async function submit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (saving.current) return;

    const values = new FormData(event.currentTarget);

    const title = String(
      values.get("title") || "",
    ).trim();

    const status = String(
      values.get("status"),
    ) as LeadStatus;

    const priority = String(
      values.get("priority"),
    ) as LeadPriority;

    const followUp = String(
      values.get("follow_up") || "",
    );

    const payload: LeadUpdate = {};

    if (title !== lead.title) {
      payload.title = title;
    }

    if (status !== lead.status) {
      payload.status = status;
    }

    if (priority !== lead.priority) {
      payload.priority = priority;
    }

    if (
      followUp !== utcInputValue(
        lead.next_follow_up_at,
      )
    ) {
      payload.next_follow_up_at = followUp
        ? followUp + ":00Z"
        : null;
    }

    setError("");
    setNotice("");

    if (!title) {
      setError("The opportunity title is required.");
      return;
    }

    if (Object.keys(payload).length === 0) {
      setNotice("No changes to save.");
      return;
    }

    saving.current = true;
    setBusy(true);

    try {
      const result = await updateLeadAction(
        lead.id,
        payload,
      );

      if (result.status !== "success") {
        setError(result.message);
        return;
      }

      onSaved(result.data);

      router.refresh();
    } catch {
      setError(
        "Update could not be confirmed. Refresh the pipeline before retrying.",
      );
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <form
      className="crm-form crm-edit-form"
      onSubmit={submit}
    >
      <h3>Edit opportunity</h3>

      <fieldset disabled={busy}>
        <label>
          Opportunity title
          <input
            name="title"
            defaultValue={lead.title}
            required
            maxLength={160}
          />
        </label>

        <div className="crm-form-grid">
          <label>
            Status
            <select
              name="status"
              defaultValue={lead.status}
            >
              {allowedStatuses.map((status) => (
                <option key={status} value={status}>
                  {closed && status === "new"
                    ? "Reopen (administrators only)"
                    : STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </label>

          <label>
            Priority
            <select
              name="priority"
              defaultValue={lead.priority}
            >
              {LEAD_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label>
          Next follow-up (UTC)
          <input
            type="datetime-local"
            name="follow_up"
            step={60}
            defaultValue={
              utcInputValue(lead.next_follow_up_at)
            }
          />
        </label>

        <p className="crm-data-caption">
          Clear the follow-up field to remove the schedule.
          Pipeline changes are validated by the server.
        </p>
      </fieldset>

      {error && (
        <p role="alert" className="crm-form-error">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="crm-form-success">
          {notice}
        </p>
      )}

      <button
        type="submit"
        className="crm-primary-button"
        disabled={busy}
      >
        {busy ? "Saving..." : "Save changes"}
      </button>
    </form>
  );
}
