"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
  fetchCRMStaff,
  assignLeadAction,
} from "./crm-actions";

import type {
  CRMPage,
  StaffMember,
  Lead,
  LeadDetail,
} from "./crm-types";

export default function CRMAssignment({
  lead,
  onSaved,
}: {
  lead: LeadDetail;
  onSaved: (lead: Lead) => void;
}) {
  const router = useRouter();

  const active = useRef(false);

  const [directory, setDirectory] =
    useState<CRMPage<StaffMember> | null>(null);

  const [selected, setSelected] =
    useState<StaffMember | null>(null);

  const [mode, setMode] =
    useState<"keep" | "assign" | "unassign">("keep");

  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState("");

  async function load(page = 1) {
    if (active.current) return;

    active.current = true;
    setBusy(true);
    setError("");

    try {
      const result = await fetchCRMStaff(page);

      if (result.status === "forbidden") {
        setDenied(true);
        setDirectory(null);
        return;
      }

      if (result.status !== "success") {
        setError(result.message);
        return;
      }

      setDirectory(result.data);
    } catch {
      setError("Staff directory could not be loaded.");
    } finally {
      active.current = false;
      setBusy(false);
    }
  }

  async function save() {
    if (active.current || denied) return;

    if (mode === "keep") return;

    if (mode === "assign" && !selected) {
      setError("Select an eligible staff member.");
      return;
    }

    const target = mode === "unassign"
      ? null
      : selected?.id ?? null;

    if (target === lead.assigned_to) {
      setError("No assignment change is required.");
      return;
    }

    active.current = true;
    setBusy(true);
    setError("");

    try {
      const result = await assignLeadAction(
        lead.id,
        target,
      );

      if (result.status !== "success") {
        setError(
          result.status === "unavailable"
            ? "Assignment could not be confirmed. Refresh before retrying."
            : result.message,
        );
        return;
      }

      setMode("keep");
      setSelected(null);

      onSaved(result.data);

      router.refresh();
    } catch {
      setError(
        "Assignment could not be confirmed. Refresh before retrying.",
      );
    } finally {
      active.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="crm-assignment-panel">
      <h3>Staff assignment</h3>

      <p className="crm-data-caption">
        {lead.assigned_to
          ? "This opportunity is assigned to staff."
          : "This opportunity is currently unassigned."}
      </p>

      {denied ? (
        <p role="status" className="crm-data-caption">
          Only administrators can change staff assignments.
        </p>
      ) : (
        <>
          {!directory && (
            <button
              type="button"
              className="crm-secondary-button"
              disabled={busy}
              onClick={() => load(1)}
            >
              {busy
                ? "Loading staff..."
                : "Manage assignment"}
            </button>
          )}

          {directory && (
            <>
              <div className="crm-assignment-options">
                <label>
                  <input
                    type="radio"
                    name="assignment_mode"
                    checked={mode === "keep"}
                    disabled={busy}
                    onChange={() => setMode("keep")}
                  />
                  Keep current assignment
                </label>

                <label>
                  <input
                    type="radio"
                    name="assignment_mode"
                    checked={mode === "assign"}
                    disabled={busy}
                    onChange={() => setMode("assign")}
                  />
                  Assign eligible staff
                </label>

                {lead.assigned_to && (
                  <label>
                    <input
                      type="radio"
                      name="assignment_mode"
                      checked={mode === "unassign"}
                      disabled={busy}
                      onChange={() => setMode("unassign")}
                    />
                    Remove assignment
                  </label>
                )}
              </div>

              {mode === "assign" && (
                <>
                  {selected && (
                    <p className="crm-data-caption">
                      Selected: {selected.email}
                    </p>
                  )}

                  <div className="crm-customer-results">
                    {directory.items.map((member) => (
                      <button
                        type="button"
                        className="crm-customer-option"
                        key={member.id}
                        disabled={busy}
                        aria-pressed={
                          selected?.id === member.id
                        }
                        onClick={() => setSelected(member)}
                      >
                        <strong>{member.email}</strong>

                        <small>
                          {member.role.split("_").join(" ")}
                          {member.id === lead.assigned_to
                            ? " - Current assignee"
                            : ""}
                        </small>
                      </button>
                    ))}

                    {directory.items.length === 0 && (
                      <p>No eligible staff found.</p>
                    )}
                  </div>

                  <div className="crm-form-buttons">
                    <button
                      type="button"
                      className="crm-secondary-button"
                      disabled={busy || directory.page <= 1}
                      onClick={() => load(directory.page - 1)}
                    >
                      Previous
                    </button>

                    <button
                      type="button"
                      className="crm-secondary-button"
                      disabled={busy || !directory.has_next_page}
                      onClick={() => load(directory.page + 1)}
                    >
                      Next
                    </button>
                  </div>
                </>
              )}

              <button
                type="button"
                className="crm-primary-button"
                disabled={
                  busy
                  || mode === "keep"
                  || (mode === "assign" && !selected)
                }
                onClick={save}
              >
                {busy ? "Processing..." : "Save assignment"}
              </button>
            </>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="crm-form-error">
          {error}
        </p>
      )}

      <p className="crm-data-caption">
        Use the Edit opportunity form above to schedule,
        change or clear the next follow-up in UTC.
      </p>
    </section>
  );
}
