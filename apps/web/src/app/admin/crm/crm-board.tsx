"use client";

import {
  stageIsVisible,
} from "./crm-filters";

import type {
  CRMFilters,
} from "./crm-filters";

import CRMEditLead from "./crm-edit-lead";
import CRMAssignment from "./crm-assignment";
import CRMActivityTimeline from "./crm-activity-timeline";
import { useRouter } from "next/navigation";
import type { DragEvent } from "react";

import {
  useState,
  useEffect,
  useRef,
} from "react";

import {
  LEAD_STATUSES,
  STATUS_LABELS,
  LEAD_TRANSITIONS,
} from "./crm-types";

import type {
  CRMPage,
  CRMResult,
  CRMSummary,
  Lead,
  LeadDetail,
  LeadStatus,
} from "./crm-types";

import {
  fetchPipelineStage,
  fetchLeadDetail,
  moveLeadAction,
} from "./crm-actions";

type StageState = {
  items: Lead[];
  page: number;
  total: number;
  hasNext: boolean;
  loading: boolean;
  error: string | null;
};

type PipelineState = Record<LeadStatus, StageState>;

type InitialStages = Partial<Record<
  LeadStatus,
  CRMResult<CRMPage<Lead>>
>>;

function createStages(
  initial: InitialStages,
  summary: CRMSummary,
): PipelineState {
  return Object.fromEntries(
    LEAD_STATUSES.map((status) => {
      const result = initial[status];

      if (!result) {
        return [
          status,
          {
            items: [],
            page: 0,
            total: 0,
            hasNext: false,
            loading: false,
            error: null,
          },
        ];
      }

      return [
        status,
        result.status === "success"
          ? {
              items: result.data.items,
              page: result.data.page,
              total: result.data.total,
              hasNext: result.data.has_next_page,
              loading: false,
              error: null,
            }
          : {
              items: [],
              page: 0,
              total: summary.pipeline[status],
              hasNext: true,
              loading: false,
              error: result.message,
            },
      ];
    }),
  ) as PipelineState;
}

function formatDate(value: string | null): string {
  if (!value) {
    return "Not scheduled";
  }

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

function isOverdue(
  lead: Lead,
  snapshot: string,
): boolean {
  return Boolean(
    lead.next_follow_up_at
    && lead.status !== "won"
    && lead.status !== "lost"
    && Date.parse(lead.next_follow_up_at)
       < Date.parse(snapshot),
  );
}

function LeadCard({
  lead,
  snapshot,
  onSelect,
}: {
  lead: Lead;
  snapshot: string;
  onSelect: (id: string) => void;
}) {
  const overdue = isOverdue(lead, snapshot);

  return (
    <button
      type="button"
      className="crm-lead-card"
      onClick={() => onSelect(lead.id)}
      aria-label={`View ${lead.title}`}
    >
      <div className="crm-lead-card-top">
        <span
          className="crm-priority-tag"
          data-priority={lead.priority}
        >
          {lead.priority}
        </span>

        <span className="crm-lead-source">
          {lead.submission_id
            ? "Website"
            : "Manual"}
        </span>
      </div>

      <strong>{lead.title}</strong>

      <div className="crm-lead-meta">
        <span>
          {lead.assigned_to
            ? "Assigned to staff"
            : "Unassigned"}
        </span>

        <span>
          {lead.customer_id
            ? "Customer linked"
            : "No customer linked"}
        </span>
      </div>

      <div
        className="crm-lead-followup"
        data-overdue={overdue}
      >
        <small>
          {overdue
            ? "Overdue follow-up"
            : "Next follow-up"}
        </small>

        <span>
          {formatDate(lead.next_follow_up_at)}
        </span>
      </div>
    </button>
  );
}

export default function CRMBoard({
  initial,
  summary,
  filters,
}: {
  initial: InitialStages;
  summary: CRMSummary;
  filters: CRMFilters;
}) {
  const router = useRouter();

  const dragRef = useRef<Lead | null>(null);
  const movingRef = useRef(false);

  const [draggedLead, setDraggedLead] =
    useState<Lead | null>(null);

  const [moving, setMoving] = useState(false);
  const [moveError, setMoveError] = useState("");

  const [view, setView] = useState<
    "board" | "list"
  >("board");

  const [stages, setStages] = useState(
    () => createStages(initial, summary),
  );

  const [selectedId, setSelectedId] =
    useState<string | null>(null);

  const [detail, setDetail] =
    useState<LeadDetail | null>(null);

  const [detailLoading, setDetailLoading] =
    useState(false);

  const [detailError, setDetailError] =
    useState<string | null>(null);

  const requests = useRef(
    new Set<LeadStatus>(),
  );

  const detailVersion = useRef(0);

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (
      selectedId
      && dialogRef.current
      && !dialogRef.current.open
    ) {
      dialogRef.current.showModal();
    }
  }, [selectedId]);

  function closeDetail() {
    detailVersion.current += 1;

    dialogRef.current?.close();

    setSelectedId(null);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(false);
  }

  async function openDetail(id: string) {
    const version = ++detailVersion.current;

    setSelectedId(id);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);

    try {
      const result = await fetchLeadDetail(id);

      if (version !== detailVersion.current) {
        return;
      }

      if (result.status === "success") {
        setDetail(result.data);
      } else {
        setDetailError(result.message);
      }
    } catch {
      if (version === detailVersion.current) {
        setDetailError(
          "Lead details could not be loaded.",
        );
      }
    } finally {
      if (version === detailVersion.current) {
        setDetailLoading(false);
      }
    }
  }

  async function loadMore(status: LeadStatus) {
    if (requests.current.has(status)) {
      return;
    }

    const current = stages[status];

    if (!current.hasNext) {
      return;
    }

    requests.current.add(status);

    setStages((previous) => ({
      ...previous,
      [status]: {
        ...previous[status],
        loading: true,
        error: null,
      },
    }));

    try {
      const result = await fetchPipelineStage(
        status,
        current.page + 1,
        filters,
      );

      if (result.status !== "success") {
        setStages((previous) => ({
          ...previous,
          [status]: {
            ...previous[status],
            error: result.message,
            loading: false,
          },
        }));

        return;
      }

      setStages((previous) => {
        const existing = previous[status];

        const unique = new Map(
          existing.items.map(
            (lead) => [lead.id, lead],
          ),
        );

        for (const lead of result.data.items) {
          unique.set(lead.id, lead);
        }

        return {
          ...previous,
          [status]: {
            items: Array.from(unique.values()),
            page: result.data.page,
            total: result.data.total,
            hasNext: result.data.has_next_page,
            loading: false,
            error: null,
          },
        };
      });
    } catch {
      setStages((previous) => ({
        ...previous,
        [status]: {
          ...previous[status],
          loading: false,
          error: "Could not load opportunities.",
        },
      }));
    } finally {
      requests.current.delete(status);
    }
  }


  function startDrag(
    event: DragEvent<HTMLDivElement>,
    lead: Lead,
  ) {
    if (
      movingRef.current
      || LEAD_TRANSITIONS[lead.status].length === 0
    ) {
      event.preventDefault();
      return;
    }

    dragRef.current = lead;
    setDraggedLead(lead);
    setMoveError("");

    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(
      "text/plain",
      lead.id,
    );
  }

  function endDrag() {
    dragRef.current = null;
    setDraggedLead(null);
  }

  function allowDrop(
    event: DragEvent<HTMLElement>,
    target: LeadStatus,
  ) {
    const lead = dragRef.current;

    if (
      !movingRef.current
      && lead
      && LEAD_TRANSITIONS[lead.status].includes(target)
    ) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    }
  }

  async function dropLead(
    event: DragEvent<HTMLElement>,
    target: LeadStatus,
  ) {
    event.preventDefault();

    const lead = dragRef.current;

    endDrag();

    if (movingRef.current || !lead) return;

    if (
      !LEAD_TRANSITIONS[lead.status].includes(target)
    ) {
      setMoveError(
        "This pipeline transition is not allowed.",
      );
      return;
    }

    movingRef.current = true;
    setMoving(true);
    setMoveError("");

    try {
      const result = await moveLeadAction(
        lead.id,
        target,
      );

      if (result.status !== "success") {
        setMoveError(
          result.status === "unavailable"
            ? "Move could not be confirmed. Refresh before retrying."
            : result.message,
        );
        return;
      }

      router.refresh();
    } catch {
      setMoveError(
        "Move could not be confirmed. Refresh before retrying.",
      );
    } finally {
      movingRef.current = false;
      setMoving(false);
    }
  }

  function stageFooter(status: LeadStatus) {
    const stage = stages[status];

    return (
      <div className="crm-stage-footer">
        {stage.error && (
          <p role="alert" className="crm-board-error">
            {stage.error}
          </p>
        )}

        {stage.hasNext && (
          <button
            type="button"
            className="crm-load-more"
            disabled={stage.loading}
            onClick={() => loadMore(status)}
          >
            {stage.loading
              ? "Loading..."
              : stage.error
                ? "Retry"
                : "Load more"}
          </button>
        )}

        <small>
          {stage.items.length} loaded
          {" / "}
          {stage.total} total
        </small>
      </div>
    );
  }

  return (
    <section className="crm-panel crm-board-panel">
      <div className="crm-panel-heading">
        <div>
          <h2>Sales pipeline</h2>
          <p>
            Drag opportunities to an allowed stage, or select a card to edit its details.
          </p>
        </div>

        <div
          className="crm-view-switch"
          aria-label="Pipeline display mode"
        >
          <button
            type="button"
            aria-pressed={view === "board"}
            onClick={() => setView("board")}
          >
            Board
          </button>

          <button
            type="button"
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
          >
            List
          </button>
        </div>
      </div>

      {moving && (
        <p role="status" className="crm-data-caption">
          Saving pipeline change...
        </p>
      )}

      {moveError && (
        <p role="alert" className="crm-form-error">
          {moveError}
        </p>
      )}

      {view === "board" ? (
        <div
          className="crm-kanban"
          role="region"
          aria-label="Sales pipeline board"
          tabIndex={0}
        >
          {LEAD_STATUSES
            .filter((status) =>
              stageIsVisible(status, filters),
            )
            .map((status) => {
            const stage = stages[status];

            return (
              <section
                className="crm-kanban-column"
                data-status={status}
                data-drop-allowed={
                  Boolean(
                    draggedLead
                    && LEAD_TRANSITIONS[
                      draggedLead.status
                    ].includes(status),
                  )
                }
                onDragOver={(event) => {
                  allowDrop(event, status);
                }}
                onDrop={(event) => {
                  void dropLead(event, status);
                }}
                key={status}
                aria-label={STATUS_LABELS[status]}
              >
                <header className="crm-column-heading">
                  <h3>{STATUS_LABELS[status]}</h3>
                  <span>{stage.total}</span>
                </header>

                <div className="crm-column-cards">
                  {stage.items.map((lead) => (
                    <div
                      key={lead.id}
                      className="crm-draggable-card"
                      draggable={
                        !moving
                        && LEAD_TRANSITIONS[
                          lead.status
                        ].length > 0
                      }
                      data-dragging={
                        draggedLead?.id === lead.id
                      }
                      onDragStart={(event) => {
                        startDrag(event, lead);
                      }}
                      onDragEnd={endDrag}
                    >
                      <LeadCard
                        lead={lead}
                        snapshot={summary.generated_at}
                        onSelect={openDetail}
                      />
                    </div>
                  ))}

                  {stage.items.length === 0
                    && !stage.error && (
                      <div className="crm-column-empty">
                        No opportunities
                      </div>
                    )}
                </div>

                {stageFooter(status)}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="crm-list-view">
          {LEAD_STATUSES
            .filter((status) =>
              stageIsVisible(status, filters),
            )
            .map((status) => (
            <section
              className="crm-list-stage"
              key={status}
              data-status={status}
            >
              <header className="crm-column-heading">
                <h3>{STATUS_LABELS[status]}</h3>
                <span>{stages[status].total}</span>
              </header>

              {stages[status].items.map((lead) => (
                <button
                  type="button"
                  className="crm-list-row"
                  key={lead.id}
                  onClick={() => openDetail(lead.id)}
                >
                  <strong>{lead.title}</strong>

                  <span
                    className="crm-priority-tag"
                    data-priority={lead.priority}
                  >
                    {lead.priority}
                  </span>

                  <span>
                    {lead.assigned_to
                      ? "Assigned"
                      : "Unassigned"}
                  </span>

                  <span>
                    {formatDate(lead.next_follow_up_at)}
                  </span>
                </button>
              ))}

              {stageFooter(status)}
            </section>
          ))}
        </div>
      )}

      <dialog
        ref={dialogRef}
        className="crm-detail-dialog"
        aria-labelledby="crm-detail-title"
        onCancel={(event) => {
          event.preventDefault();
          closeDetail();
        }}
      >
        <header className="crm-detail-heading">
          <h2 id="crm-detail-title">
            Opportunity details
          </h2>

          <button
            type="button"
            className="crm-secondary-button"
            onClick={closeDetail}
          >
            Close
          </button>
        </header>

        {detailLoading && (
          <p role="status">Loading opportunity...</p>
        )}

        {detailError && (
          <p role="alert">{detailError}</p>
        )}

        {detail && (
          <div className="crm-detail-content">
            <h3>{detail.title}</h3>

            <dl className="crm-detail-fields">
              <dt>Status</dt>
              <dd>{STATUS_LABELS[detail.status]}</dd>

              <dt>Priority</dt>
              <dd>{detail.priority}</dd>

              <dt>Source</dt>
              <dd>
                {detail.source_kind || "Manual"}
              </dd>

              <dt>Follow-up</dt>
              <dd>
                {formatDate(detail.next_follow_up_at)}
              </dd>

              <dt>Created</dt>
              <dd>{formatDate(detail.created_at)}</dd>

              <dt>Assignment</dt>
              <dd>
                {detail.assigned_to
                  ? "Assigned to staff"
                  : "Unassigned"}
              </dd>
            </dl>

            <CRMEditLead
              key={`${detail.id}:${detail.updated_at}`}
              lead={detail}
              onSaved={(updated) => {
                setDetail((current) =>
                  current?.id === updated.id
                    ? { ...current, ...updated }
                    : current,
                );
              }}
            />

            <CRMAssignment
              key={`${detail.id}:${detail.updated_at}`}
              lead={detail}
              onSaved={(updated) => {
                setDetail((current) =>
                  current?.id === updated.id
                    ? { ...current, ...updated }
                    : current,
                );
              }}
            />

            <CRMActivityTimeline
              key={detail.id}
              leadId={detail.id}
            />

            <h3>Customer information</h3>

            {detail.customer ? (
              <dl className="crm-detail-fields">
                <dt>Name</dt>
                <dd>{detail.customer.name}</dd>

                <dt>Email</dt>
                <dd>{detail.customer.email}</dd>

                <dt>Company</dt>
                <dd>
                  {detail.customer.company || "Not set"}
                </dd>

                <dt>Telephone</dt>
                <dd>
                  {detail.customer.telephone || "Not set"}
                </dd>
              </dl>
            ) : (
              <p>No customer linked.</p>
            )}
          </div>
        )}
      </dialog>
    </section>
  );
}
