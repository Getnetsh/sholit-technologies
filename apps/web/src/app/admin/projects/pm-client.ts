import "server-only";

import { cookies } from "next/headers";
import { validatePMResponse } from "./pm-validation";

import {
  PROJECT_STATUSES,
  PRIORITIES,
  validId,
  validCount,
} from "./pm-types";

import type {
  ManagedProject,
  ProjectTask,
  ProjectMilestone,
  ProjectMember,
  ProjectActivity,
  ProjectProgress,
  PMStaff,
  PMPage,
  PMResult,
  PMErrorStatus,
  ProjectFilters,
  TaskFilters,
  ProjectCreate,
  ProjectUpdate,
  LeadConversion,
  TaskCreate,
  TaskUpdate,
  TaskStatus,
  MilestoneCreate,
  MilestoneUpdate,
  MemberCreate,
  ProjectRole,
} from "./pm-types";

const API_URL = (
  process.env.SHOLIT_API_URL
  || "http://localhost:8000"
).replace(/[/]+$/, "");

const PREFIX = "/api/v1/admin/pm";

const errors: Record<PMErrorStatus, string> = {
  unauthenticated: "Please sign in again.",
  forbidden: "You do not have permission for this operation.",
  not_found: "The requested record was not found.",
  conflict: "The operation conflicts with the current project state.",
  invalid: "Please check the provided information.",
  unavailable: "Project management is temporarily unavailable.",
};

function failure<T>(status: PMErrorStatus): PMResult<T> {
  return {
    status,
    message: errors[status],
  };
}

function statusError(code: number): PMErrorStatus {
  switch (code) {
    case 401: return "unauthenticated";
    case 403: return "forbidden";
    case 404: return "not_found";
    case 409: return "conflict";
    case 400:
    case 422: return "invalid";
    default: return "unavailable";
  }
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null
    && typeof value === "object"
    && !Array.isArray(value);
}

function validProject(value: unknown): value is ManagedProject {
  if (!object(value)) return false;

  return validId(value.id)
    && validId(value.created_by)
    && (value.lead_id === null || validId(value.lead_id))
    && (value.customer_id === null || validId(value.customer_id))
    && typeof value.name === "string"
    && (value.description === null || typeof value.description === "string")
    && PROJECT_STATUSES.some(status => status === value.status)
    && PRIORITIES.some(priority => priority === value.priority)
    && (value.start_date === null || typeof value.start_date === "string")
    && (value.due_date === null || typeof value.due_date === "string")
    && typeof value.created_at === "string"
    && Number.isFinite(Date.parse(value.created_at))
    && typeof value.updated_at === "string"
    && Number.isFinite(Date.parse(value.updated_at));
}

function validProgress(value: unknown): value is ProjectProgress {
  if (!object(value)) return false;

  if (
    !validCount(value.total_tasks)
    || !validCount(value.completed_tasks)
    || !validCount(value.cancelled_tasks)
    || !validCount(value.overdue_tasks)
    || typeof value.completion_rate !== "number"
    || !Number.isFinite(value.completion_rate)
  ) {
    return false;
  }

  const eligible = value.total_tasks - value.cancelled_tasks;

  if (
    eligible < 0
    || value.completed_tasks > eligible
    || value.overdue_tasks > eligible - value.completed_tasks
  ) {
    return false;
  }

  const expected = eligible
    ? value.completed_tasks / eligible * 100
    : 0;

  return value.completion_rate >= 0
    && value.completion_rate <= 100
    && Math.abs(value.completion_rate - expected) <= 0.005001;
}

function validPage(
  value: unknown,
  validateItem: (item: unknown) => boolean,
): boolean {
  return object(value)
    && Array.isArray(value.items)
    && value.items.every(validateItem)
    && validCount(value.page)
    && value.page >= 1
    && validCount(value.page_size)
    && value.page_size >= 1
    && value.page_size <= 100
    && value.items.length <= value.page_size
    && validCount(value.total)
    && typeof value.has_next_page === "boolean";
}

function projectRecord(projectId: string) {
  return (value: unknown) =>
    object(value)
    && value.project_id === projectId;
}

async function request<T>(
  path: string,
  method = "GET",
  payload?: unknown,
  validate?: (value: unknown) => boolean,
): Promise<PMResult<T>> {

  try {
    const store = await cookies();

    const token = store.get(
      "sholit_admin_session",
    )?.value;

    if (!token) {
      return failure("unauthenticated");
    }

    const response = await fetch(
      `${API_URL}${PREFIX}${path}`,
      {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          ...(payload !== undefined
            ? { "Content-Type": "application/json" }
            : {}),
        },
        body: payload === undefined
          ? undefined
          : JSON.stringify(payload),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      },
    );

    if (!response.ok) {
      return failure(statusError(response.status));
    }

    if (response.status === 204) {

      if (!validatePMResponse(path, method, undefined)) {
        return failure("unavailable");
      }

      return { status: "success", data: undefined as T };
    }

    const data: unknown = await response.json();

    if (
      !validatePMResponse(path, method, data)
      || !object(data)
      || (validate && !validate(data))
    ) {
      return failure("unavailable");
    }

    return {
      status: "success",
      data: data as T,
    };

  } catch {
    return failure("unavailable");
  }
}

function query(values: object): string {

  const result = new URLSearchParams();

  for (const [key, value] of Object.entries(values)) {

    if (value !== undefined && value !== null && value !== "") {
      result.set(key, String(value));
    }
  }

  const encoded = result.toString();

  return encoded ? `?${encoded}` : "";
}

function projectPath(id: string) {
  return `/projects/${encodeURIComponent(id)}`;
}

export function loadProjects(filters: ProjectFilters = {}) {
  return request<PMPage<ManagedProject>>(
    "/projects" + query(filters),
    "GET",
    undefined,
    value => validPage(value, validProject),
  );
}

export function loadProject(id: string) {

  if (!validId(id)) {
    return Promise.resolve(failure<ManagedProject>("invalid"));
  }

  return request<ManagedProject>(
    projectPath(id),
    "GET",
    undefined,
    value => validProject(value) && value.id === id,
  );
}

export function createProject(payload: ProjectCreate) {
  return request<ManagedProject>(
    "/projects", "POST", payload, validProject,
  );
}

export function convertProject(payload: LeadConversion) {
  return request<ManagedProject>(
    "/projects/convert",
    "POST",
    payload,
    value => validProject(value)
      && value.lead_id === payload.lead_id,
  );
}

export function updateProject(id: string, payload: ProjectUpdate) {
  if (!validId(id)) {
    return Promise.resolve(failure<ManagedProject>("invalid"));
  }

  return request<ManagedProject>(
    projectPath(id),
    "PATCH",
    payload,
    value => validProject(value) && value.id === id,
  );
}

export function loadProjectProgress(id: string) {
  if (!validId(id)) {
    return Promise.resolve(failure<ProjectProgress>("invalid"));
  }

  return request<ProjectProgress>(
    projectPath(id) + "/progress",
    "GET",
    undefined,
    validProgress,
  );
}

export function loadTasks(id: string, filters: TaskFilters = {}) {
  if (!validId(id)) {
    return Promise.resolve(failure<PMPage<ProjectTask>>("invalid"));
  }

  return request<PMPage<ProjectTask>>(
    projectPath(id) + "/tasks" + query(filters),
    "GET",
    undefined,
    value => validPage(value, projectRecord(id)),
  );
}

export function loadTask(id: string, taskId: string) {
  if (!validId(id) || !validId(taskId)) {
    return Promise.resolve(failure<ProjectTask>("invalid"));
  }

  return request<ProjectTask>(
    projectPath(id) + `/tasks/${encodeURIComponent(taskId)}`,
    "GET",
    undefined,
    value => object(value)
      && value.project_id === id
      && value.id === taskId,
  );
}

export function createTask(id: string, payload: TaskCreate) {
  if (!validId(id)) {
    return Promise.resolve(failure<ProjectTask>("invalid"));
  }

  return request<ProjectTask>(
    projectPath(id) + "/tasks",
    "POST", payload, projectRecord(id),
  );
}

export function updateTask(
  id: string,
  taskId: string,
  payload: TaskUpdate,
) {
  if (!validId(id) || !validId(taskId)) {
    return Promise.resolve(failure<ProjectTask>("invalid"));
  }

  return request<ProjectTask>(
    projectPath(id) + `/tasks/${encodeURIComponent(taskId)}`,
    "PATCH", payload,
    value => object(value)
      && value.project_id === id
      && value.id === taskId,
  );
}

export function updateTaskProgress(
  id: string,
  taskId: string,
  status: TaskStatus,
) {
  if (!validId(id) || !validId(taskId)) {
    return Promise.resolve(failure<ProjectTask>("invalid"));
  }

  return request<ProjectTask>(
    projectPath(id)
      + `/tasks/${encodeURIComponent(taskId)}/progress`,
    "PATCH", { status },
    value => object(value)
      && value.project_id === id
      && value.id === taskId,
  );
}

export function loadMilestones(id: string, page = 1) {
  if (!validId(id)) {
    return Promise.resolve(
      failure<PMPage<ProjectMilestone>>("invalid"),
    );
  }

  return request<PMPage<ProjectMilestone>>(
    projectPath(id) + "/milestones" + query({ page }),
    "GET",
    undefined,
    value => validPage(value, projectRecord(id)),
  );
}

export function loadMilestone(id: string, milestoneId: string) {
  if (!validId(id) || !validId(milestoneId)) {
    return Promise.resolve(failure<ProjectMilestone>("invalid"));
  }

  return request<ProjectMilestone>(
    projectPath(id)
      + `/milestones/${encodeURIComponent(milestoneId)}`,
    "GET",
    undefined,
    value => object(value)
      && value.project_id === id
      && value.id === milestoneId,
  );
}

export function createMilestone(
  id: string,
  payload: MilestoneCreate,
) {
  if (!validId(id)) {
    return Promise.resolve(failure<ProjectMilestone>("invalid"));
  }

  return request<ProjectMilestone>(
    projectPath(id) + "/milestones",
    "POST", payload, projectRecord(id),
  );
}

export function updateMilestone(
  id: string,
  milestoneId: string,
  payload: MilestoneUpdate,
) {
  if (!validId(id) || !validId(milestoneId)) {
    return Promise.resolve(failure<ProjectMilestone>("invalid"));
  }

  return request<ProjectMilestone>(
    projectPath(id)
      + `/milestones/${encodeURIComponent(milestoneId)}`,
    "PATCH", payload,
    value => object(value)
      && value.project_id === id
      && value.id === milestoneId,
  );
}

export function loadMembers(id: string, page = 1) {
  if (!validId(id)) {
    return Promise.resolve(
      failure<PMPage<ProjectMember>>("invalid"),
    );
  }

  return request<PMPage<ProjectMember>>(
    projectPath(id) + "/members" + query({ page }),
    "GET",
    undefined,
    value => validPage(value, projectRecord(id)),
  );
}

export function addMember(id: string, payload: MemberCreate) {
  if (!validId(id) || !validId(payload.staff_id)) {
    return Promise.resolve(failure<ProjectMember>("invalid"));
  }

  return request<ProjectMember>(
    projectPath(id) + "/members",
    "POST", payload,
    value => object(value)
      && value.project_id === id
      && value.staff_id === payload.staff_id,
  );
}

export function updateMember(
  id: string,
  staffId: string,
  role: ProjectRole,
) {
  if (!validId(id) || !validId(staffId)) {
    return Promise.resolve(failure<ProjectMember>("invalid"));
  }

  return request<ProjectMember>(
    projectPath(id) + `/members/${encodeURIComponent(staffId)}`,
    "PATCH", { project_role: role },
    value => object(value)
      && value.project_id === id
      && value.staff_id === staffId,
  );
}

export function removeMember(id: string, staffId: string) {
  if (!validId(id) || !validId(staffId)) {
    return Promise.resolve(failure<void>("invalid"));
  }

  return request<void>(
    projectPath(id) + `/members/${encodeURIComponent(staffId)}`,
    "DELETE",
  );
}

export function loadActivities(id: string, page = 1) {
  if (!validId(id)) {
    return Promise.resolve(
      failure<PMPage<ProjectActivity>>("invalid"),
    );
  }

  return request<PMPage<ProjectActivity>>(
    projectPath(id) + "/activities" + query({ page }),
    "GET",
    undefined,
    value => validPage(value, projectRecord(id)),
  );
}

export function loadStaff(page = 1) {
  return request<PMPage<PMStaff>>(
    "/staff" + query({ page }),
    "GET",
    undefined,
    value => validPage(
      value,
      item => object(item)
        && validId(item.id)
        && typeof item.email === "string"
        && ["super_admin", "admin", "support_manager", "employee"]
          .some(role => role === item.role),
    ),
  );
}
