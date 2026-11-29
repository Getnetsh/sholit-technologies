"use client";

import { useState, useRef } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";

import {
  createProjectAction,
  convertProjectAction,
  updateProjectAction,
} from "./pm-actions";

import {
  PRIORITIES,
  PROJECT_LABELS,
  validId,
} from "./pm-types";

import type {
  ManagedProject,
  ProjectStatus,
  ProjectUpdate,
  Priority,
} from "./pm-types";

const transitions: Record<ProjectStatus, ProjectStatus[]> = {
  planning: ["in_progress", "on_hold", "cancelled"],
  in_progress: ["on_hold", "under_review", "cancelled"],
  on_hold: ["planning", "in_progress", "cancelled"],
  under_review: ["in_progress", "completed", "cancelled"],
  completed: ["planning"],
  cancelled: ["planning"],
};

export default function PMProjectForm({
  project,
}: {
  project?: ManagedProject;
}) {

  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);

  const [mode, setMode] =
    useState<"manual" | "convert">("manual");

  const [formVersion, setFormVersion] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {

    event.preventDefault();

    if (busy.current) return;

    const data = new FormData(event.currentTarget);

    const name = String(data.get("name") || "").trim();
    const description =
      String(data.get("description") || "").trim() || null;

    const start_date =
      String(data.get("start_date") || "") || null;

    const due_date =
      String(data.get("due_date") || "") || null;

    const priority = String(
      data.get("priority") || "medium",
    ) as Priority;

    const lead_id = String(data.get("lead_id") || "").trim();
    const customer_id =
      String(data.get("customer_id") || "").trim();

    if ((!project && mode === "convert") && !validId(lead_id)) {
      setError("Enter a valid won CRM opportunity identifier.");
      return;
    }

    if ((project || mode === "manual") && !name) {
      setError("Enter the project name.");
      return;
    }

    if (customer_id && !validId(customer_id)) {
      setError("Enter a valid customer identifier.");
      return;
    }

    if (start_date && due_date && due_date < start_date) {
      setError("The due date cannot precede the start date.");
      return;
    }

    busy.current = true;
    setPending(true);
    setError("");

    try {

      let result;

      if (project) {

        const status = String(
          data.get("status"),
        ) as ProjectStatus;

        const changes: ProjectUpdate = {};

        if (name !== project.name) changes.name = name;
        if (description !== project.description)
          changes.description = description;
        if (priority !== project.priority)
          changes.priority = priority;
        if (status !== project.status)
          changes.status = status;
        if (start_date !== project.start_date)
          changes.start_date = start_date;
        if (due_date !== project.due_date)
          changes.due_date = due_date;

        if (Object.keys(changes).length === 0) {
          dialog.current?.close();
          return;
        }

        result = await updateProjectAction(
          project.id,
          changes,
        );

      } else if (mode === "convert") {

        result = await convertProjectAction({
          lead_id,
          name: name || null,
          description,
          start_date,
          due_date,
        });

      } else {

        result = await createProjectAction({
          name,
          description,
          priority,
          customer_id: customer_id || null,
          start_date,
          due_date,
        });
      }

      if (result.status !== "success") {

        setError(
          result.message
          + (result.status === "unavailable"
            ? " Refresh and check existing records before retrying."
            : ""),
        );

        return;
      }

      dialog.current?.close();

      if (!project) {
        router.push(
          "/admin/projects?project=" + result.data.id,
        );
      }

      router.refresh();

    } catch {

      setError(
        "Request failed. Refresh and verify existing records before retrying.",
      );

    } finally {

      busy.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={project ? "pm-button" : "pm-primary"}
        onClick={() => {
          setError("");
          setMode("manual");
          setFormVersion(value => value + 1);
          dialog.current?.showModal();
        }}
      >
        {project ? "Edit project" : "+ New project"}
      </button>

      <dialog
        ref={dialog}
        className="pm-dialog"
        onCancel={event => {
          if (busy.current) event.preventDefault();
        }}
      >
        <form key={formVersion} className="pm-form" onSubmit={submit}>

          <h2>{project ? "Edit project" : "Create project"}</h2>

          {!project && (
            <label>
              Creation method
              <select
                value={mode}
                onChange={event => setMode(
                  event.target.value as "manual" | "convert",
                )}
                disabled={pending}
              >
                <option value="manual">Manual project</option>
                <option value="convert">Convert CRM opportunity</option>
              </select>
            </label>
          )}

          {!project && mode === "convert" && (
            <label>
              Won CRM opportunity UUID
              <input name="lead_id" required />
            </label>
          )}

          {!project && mode === "manual" && (
            <label>
              Customer UUID (optional)
              <input name="customer_id" />
            </label>
          )}

          <label>
            Project name
            <input
              name="name"
              defaultValue={project?.name || ""}
              required={!!project || mode === "manual"}
              maxLength={160}
            />
          </label>

          <label>
            Description
            <textarea
              name="description"
              defaultValue={project?.description || ""}
              rows={4}
              maxLength={10000}
            />
          </label>

          {(project || mode === "manual") && (
            <label>
              Priority
              <select
                name="priority"
                defaultValue={project?.priority || "medium"}
              >
                {PRIORITIES.map(value => (
                  <option value={value} key={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          )}

          {project && (
            <label>
              Project status
              <select
                name="status"
                defaultValue={project.status}
              >
                {[project.status, ...transitions[project.status]]
                  .map(value => (
                    <option key={value} value={value}>
                      {PROJECT_LABELS[value]}
                    </option>
                  ))}
              </select>
            </label>
          )}

          <div className="pm-form-grid">
            <label>
              Start date
              <input
                type="date"
                name="start_date"
                defaultValue={project?.start_date || ""}
              />
            </label>
            <label>
              Due date
              <input
                type="date"
                name="due_date"
                defaultValue={project?.due_date || ""}
              />
            </label>
          </div>

          {error && <p role="alert">{error}</p>}

          <div className="pm-form-actions">

            <button
              type="button"
              className="pm-button"
              disabled={pending}
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="pm-primary"
              disabled={pending}
            >
              {pending ? "Saving..." : "Save project"}
            </button>

          </div>
        </form>
      </dialog>
    </>
  );
}
