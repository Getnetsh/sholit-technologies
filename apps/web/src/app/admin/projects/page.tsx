import type { Metadata } from "next";

import Link from "next/link";
import { redirect } from "next/navigation";

import {
  loadProjects,
  loadProject,
  loadProjectProgress,
} from "./pm-client";

import {
  PROJECT_STATUSES,
  PROJECT_LABELS,
  PRIORITIES,
  validId,
} from "./pm-types";

import type {
  ProjectStatus,
  Priority,
} from "./pm-types";

import PMProjectForm from "./pm-project-form";
import PMWorkspace from "./pm-workspace";

import "./pm.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Project management | Sholit Technologies",
  robots: { index: false, follow: false },
};

type SearchParams = Record<
  string,
  string | string[] | undefined
>;

function single(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function dateLabel(value: string | null) {
  return value || "Not scheduled";
}

export default async function ProjectManagementPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {

  const raw = await searchParams;

  const search = single(raw.search).trim().slice(0, 160);

  const statusValue = single(raw.status);
  const priorityValue = single(raw.priority);

  const status = PROJECT_STATUSES.find(
    value => value === statusValue,
  ) as ProjectStatus | undefined;

  const priority = PRIORITIES.find(
    value => value === priorityValue,
  ) as Priority | undefined;

  const requestedPage = Number(single(raw.page) || "1");

  const currentPage =
    Number.isSafeInteger(requestedPage)
    && requestedPage >= 1
    && requestedPage <= 10000
      ? requestedPage
      : 1;

  const selected = single(raw.project);

  function href(page: number, project?: string) {

    const params = new URLSearchParams();

    if (search) params.set("search", search);
    if (status) params.set("status", status);
    if (priority) params.set("priority", priority);

    if (page > 1) params.set("page", String(page));
    if (project) params.set("project", project);

    const encoded = params.toString();

    return "/admin/projects" + (
      encoded ? `?${encoded}` : ""
    );
  }

  const result = await loadProjects({
    search,
    status,
    priority,
    page: currentPage,
    page_size: 12,
  });

  if (result.status === "unauthenticated") {
    redirect("/admin");
  }

  if (result.status !== "success") {
    return (
      <main className="sholit-admin-page sholit-pm">
        <h1>Project management</h1>
        <div className="pm-panel" role="alert">
          <h2>Projects unavailable</h2>
          <p>{result.message}</p>
          <Link href="/admin">Back to dashboard</Link>
        </div>
      </main>
    );
  }

  const records = result.data;

  const selectedProject = validId(selected)
    ? await loadProject(selected)
    : null;

  const progress = selectedProject?.status === "success"
    ? await loadProjectProgress(selectedProject.data.id)
    : null;

  if (
    selectedProject?.status === "unauthenticated"
    || progress?.status === "unauthenticated"
  ) {
    redirect("/admin");
  }

  const pageCounts = {
    planning: records.items.filter(
      project => project.status === "planning",
    ).length,

    active: records.items.filter(
      project => project.status === "in_progress",
    ).length,

    completed: records.items.filter(
      project => project.status === "completed",
    ).length,
  };

  return (
    <main className="sholit-admin-page sholit-pm">

      <header className="sholit-admin-page-heading pm-heading">
        <div>
          <p className="sholit-admin-eyebrow pm-eyebrow">Business management</p>
          <h1>Project management</h1>
          <p>
            Organize software delivery, milestones and project teams.
          </p>
        </div>

        <div className="pm-form-actions">
          <PMProjectForm />
          <Link className="pm-button" href="/admin">
            Back to dashboard
          </Link>
        </div>
      </header>

      <section className="sholit-admin-stat-grid pm-metrics" aria-label="Project statistics">

        {[
          ["Matching projects", records.total],
          ["Planning on this page", pageCounts.planning],
          ["In progress on this page", pageCounts.active],
          ["Completed on this page", pageCounts.completed],
        ].map(([label, amount]) => (
          <article className="sholit-admin-stat pm-metric" key={label}>
            <span>{label}</span>
            <strong>{amount}</strong>
          </article>
        ))}

      </section>

      <section className="pm-panel">

        <div className="pm-section-heading">
          <div>
            <h2>Project portfolio</h2>
            <p>{records.total} matching accessible projects</p>
          </div>
        </div>

        <form
          className="pm-filters"
          method="get"
          action="/admin/projects"
        >
          <label>
            Search
            <input
              name="search"
              placeholder="Project name"
              defaultValue={search}
              maxLength={160}
            />
          </label>

          <label>
            Status
            <select name="status" defaultValue={status || ""}>
              <option value="">All statuses</option>
              {PROJECT_STATUSES.map(value => (
                <option key={value} value={value}>
                  {PROJECT_LABELS[value]}
                </option>
              ))}
            </select>
          </label>

          <label>
            Priority
            <select name="priority" defaultValue={priority || ""}>
              <option value="">All priorities</option>
              {PRIORITIES.map(value => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <div className="pm-filter-actions">
            <button type="submit" className="pm-primary">
              Apply filters
            </button>
            <Link href="/admin/projects" className="pm-button">
              Clear
            </Link>
          </div>
        </form>

        {records.items.length === 0 ? (

          <div className="pm-empty">
            <h3>No matching projects</h3>
            <p>
              Projects will appear here when accessible records
              are available.
            </p>
          </div>

        ) : (

          <div className="pm-project-grid">

            {records.items.map(project => (

              <article
                className="pm-project-card"
                key={project.id}
              >

                <div className="pm-project-top">
                  <span
                    className="pm-status"
                    data-status={project.status}
                  >
                    {PROJECT_LABELS[project.status]}
                  </span>

                  <span
                    className="pm-priority"
                    data-priority={project.priority}
                  >
                    {project.priority}
                  </span>
                </div>

                <h3>{project.name}</h3>

                <p className="pm-description">
                  {project.description || "No description provided."}
                </p>

                <dl>
                  <div>
                    <dt>Source</dt>
                    <dd>
                      {project.lead_id
                        ? "CRM opportunity"
                        : "Manual project"}
                    </dd>
                  </div>
                  <div>
                    <dt>Deadline</dt>
                    <dd>{dateLabel(project.due_date)}</dd>
                  </div>
                </dl>

                <Link
                  className="pm-button"
                  href={href(currentPage, project.id)}
                >
                  View project
                </Link>

              </article>

            ))}

          </div>

        )}

        <nav className="pm-pagination" aria-label="Project pages">
          {currentPage > 1 && (
            <Link className="pm-button" href={href(currentPage - 1)}>
              Previous
            </Link>
          )}

          <span>Page {currentPage}</span>

          {records.has_next_page && currentPage < 10000 && (
            <Link className="pm-button" href={href(currentPage + 1)}>
              Next
            </Link>
          )}
        </nav>

      </section>

      {selected && (

        <section className="pm-panel" aria-label="Selected project">

          <div className="pm-section-heading">
            <h2>Project details</h2>

            <Link className="pm-button" href={href(currentPage)}>
              Close details
            </Link>
          </div>

          {selectedProject?.status === "success" ? (

            <>
              <div className="pm-section-heading">
                <h3>{selectedProject.data.name}</h3>
                <PMProjectForm
                  key={selectedProject.data.updated_at}
                  project={selectedProject.data}
                />
              </div>

              <p>
                {selectedProject.data.description
                  || "No description provided."}
              </p>

              <dl className="pm-detail-fields">
                <div>
                  <dt>Status</dt>
                  <dd>
                    {PROJECT_LABELS[selectedProject.data.status]}
                  </dd>
                </div>

                <div>
                  <dt>Priority</dt>
                  <dd>{selectedProject.data.priority}</dd>
                </div>

                <div>
                  <dt>Start date</dt>
                  <dd>{dateLabel(selectedProject.data.start_date)}</dd>
                </div>

                <div>
                  <dt>Due date</dt>
                  <dd>{dateLabel(selectedProject.data.due_date)}</dd>
                </div>
              </dl>

              {progress?.status === "success" ? (

                <section className="pm-progress">

                  <div className="pm-section-heading">
                    <h3>Project completion</h3>
                    <strong>
                      {progress.data.completion_rate.toFixed(1)}%
                    </strong>
                  </div>

                  <progress
                    max={100}
                    value={progress.data.completion_rate}
                    aria-label="Project completion percentage"
                  />

                  <div className="pm-progress-stats">

                    {[
                      ["Total tasks", progress.data.total_tasks],
                      ["Completed", progress.data.completed_tasks],
                      ["Cancelled", progress.data.cancelled_tasks],
                      ["Overdue", progress.data.overdue_tasks],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <span>{label}</span>
                        <strong>{value}</strong>
                      </div>
                    ))}

                  </div>

                  <p className="pm-caption">
                    Cancelled tasks are excluded from the completion rate.
                  </p>

                </section>

              ) : (

                <p role="alert">
                  Project progress is temporarily unavailable.
                </p>

              )}

              <PMWorkspace
                key={selectedProject.data.id}
                project={selectedProject.data}
              />

            </>

          ) : (

            <p role="alert">
              {selectedProject?.message || "Invalid project identifier."}
            </p>

          )}

        </section>

      )}

    </main>
  );
}
