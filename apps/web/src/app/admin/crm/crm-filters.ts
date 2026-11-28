import {
  LEAD_STATUSES,
  LEAD_PRIORITIES,
} from "./crm-types";

import type {
  LeadStatus,
  LeadPriority,
  LeadFilters,
} from "./crm-types";

export type AssignmentFilter =
  | "all"
  | "assigned"
  | "unassigned";

export interface CRMFilters {
  search: string;
  status: LeadStatus | "all";
  priority: LeadPriority | "all";
  assignment: AssignmentFilter;
}

export type CRMSearchParams = Record<
  string,
  string | string[] | undefined
>;

function single(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function normalizeCRMFilters(
  raw: Record<string, unknown> = {},
): CRMFilters {
  const search = single(raw.search)
    .trim()
    .slice(0, 160);

  const status = single(raw.status) as LeadStatus;

  const priority = single(
    raw.priority,
  ) as LeadPriority;

  const assignment = single(raw.assignment);

  return {
    search,
    status: LEAD_STATUSES.includes(status)
      ? status
      : "all",
    priority: LEAD_PRIORITIES.includes(priority)
      ? priority
      : "all",
    assignment:
      assignment === "assigned"
      || assignment === "unassigned"
        ? assignment
        : "all",
  };
}

export function hasActiveFilters(
  filters: CRMFilters,
): boolean {
  return Boolean(
    filters.search
    || filters.status !== "all"
    || filters.priority !== "all"
    || filters.assignment !== "all",
  );
}

export function buildLeadFilters(
  filters: CRMFilters,
  page = 1,
  pageSize = 20,
  stage?: LeadStatus,
): LeadFilters {
  const result: LeadFilters = {
    page,
    page_size: pageSize,
  };

  if (filters.search) {
    result.search = filters.search;
  }

  if (stage) {
    result.status = stage;
  } else if (filters.status !== "all") {
    result.status = filters.status;
  }

  if (filters.priority !== "all") {
    result.priority = filters.priority;
  }

  if (filters.assignment === "unassigned") {
    result.unassigned = true;
  }

  if (filters.assignment === "assigned") {
    result.unassigned = false;
  }

  return result;
}

export function filterQuery(
  filters: CRMFilters,
): string {
  const params = new URLSearchParams();

  if (filters.search) {
    params.set("search", filters.search);
  }

  if (filters.status !== "all") {
    params.set("status", filters.status);
  }

  if (filters.priority !== "all") {
    params.set("priority", filters.priority);
  }

  if (filters.assignment !== "all") {
    params.set("assignment", filters.assignment);
  }

  const query = params.toString();

  return query ? `?${query}` : "";
}

export function stageIsVisible(
  status: LeadStatus,
  filters: CRMFilters,
): boolean {
  return (
    filters.status === "all"
    || filters.status === status
  );
}
