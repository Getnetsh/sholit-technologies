import {
  PROJECT_STATUSES,
  TASK_STATUSES,
  MILESTONE_STATUSES,
  PRIORITIES,
  PROJECT_ROLES,
  validId,
  validCount,
} from "./pm-types";

export function record(
  value: unknown,
): value is Record<string, unknown> {
  return value !== null
    && typeof value === "object"
    && !Array.isArray(value);
}

function nullableId(value: unknown): boolean {
  return value === null || validId(value);
}

function nullableText(value: unknown): boolean {
  return value === null || typeof value === "string";
}

function nonempty(value: unknown): boolean {
  return typeof value === "string"
    && value.trim().length > 0;
}

function oneOf(
  value: unknown,
  values: readonly string[],
): boolean {
  return typeof value === "string"
    && values.includes(value);
}

export function validDate(value: unknown): boolean {

  if (
    typeof value !== "string"
    || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)
  ) {
    return false;
  }

  const parsed = new Date(value + "T00:00:00Z");

  return Number.isFinite(parsed.getTime())
    && parsed.toISOString().slice(0, 10) === value;
}

function nullableDate(value: unknown): boolean {
  return value === null || validDate(value);
}

export function validTimestamp(value: unknown): boolean {
  return typeof value === "string"
    && /(?:Z|[+-][0-9]{2}:[0-9]{2})$/.test(value)
    && Number.isFinite(Date.parse(value));
}

function validSchedule(value: Record<string, unknown>): boolean {

  if (
    !nullableDate(value.start_date)
    || !nullableDate(value.due_date)
  ) {
    return false;
  }

  return !(
    typeof value.start_date === "string"
    && typeof value.due_date === "string"
    && value.start_date > value.due_date
  );
}

function timestamps(value: Record<string, unknown>): boolean {
  return validTimestamp(value.created_at)
    && validTimestamp(value.updated_at);
}

export function validateProject(value: unknown): boolean {

  return record(value)
    && validId(value.id)
    && validId(value.created_by)
    && nullableId(value.lead_id)
    && nullableId(value.customer_id)
    && nonempty(value.name)
    && nullableText(value.description)
    && oneOf(value.status, PROJECT_STATUSES)
    && oneOf(value.priority, PRIORITIES)
    && validSchedule(value)
    && timestamps(value);
}

export function validateTask(value: unknown): boolean {

  return record(value)
    && validId(value.id)
    && validId(value.project_id)
    && nullableId(value.milestone_id)
    && nullableId(value.assignee_id)
    && validId(value.created_by)
    && nonempty(value.title)
    && nullableText(value.description)
    && oneOf(value.status, TASK_STATUSES)
    && oneOf(value.priority, PRIORITIES)
    && (
      value.estimated_minutes === null
      || (
        validCount(value.estimated_minutes)
        && value.estimated_minutes <= 10000000
      )
    )
    && validSchedule(value)
    && timestamps(value);
}

export function validateMilestone(value: unknown): boolean {

  return record(value)
    && validId(value.id)
    && validId(value.project_id)
    && nonempty(value.title)
    && nullableText(value.description)
    && nullableDate(value.due_date)
    && oneOf(value.status, MILESTONE_STATUSES)
    && timestamps(value);
}

export function validateMember(value: unknown): boolean {

  return record(value)
    && validId(value.project_id)
    && validId(value.staff_id)
    && validId(value.added_by)
    && oneOf(value.project_role, PROJECT_ROLES)
    && validTimestamp(value.joined_at);
}

export function validateActivity(value: unknown): boolean {

  return record(value)
    && validId(value.id)
    && validId(value.project_id)
    && nullableId(value.actor_id)
    && nonempty(value.activity_type)
    && nonempty(value.description)
    && validTimestamp(value.created_at);
}

export function validateStaff(value: unknown): boolean {

  return record(value)
    && validId(value.id)
    && nonempty(value.email)
    && oneOf(value.role, [
      "super_admin",
      "admin",
      "support_manager",
      "employee",
    ]);
}

export function validateProgress(value: unknown): boolean {

  if (!record(value)) return false;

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

  const eligible =
    value.total_tasks - value.cancelled_tasks;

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
    && Math.abs(
      value.completion_rate - expected,
    ) <= 0.005001;
}

export function validatePage(
  value: unknown,
  validateItem: (item: unknown) => boolean,
): boolean {

  if (
    !record(value)
    || !Array.isArray(value.items)
    || !validCount(value.page)
    || value.page < 1
    || value.page > 10000
    || !validCount(value.page_size)
    || value.page_size < 1
    || value.page_size > 100
    || !validCount(value.total)
    || typeof value.has_next_page !== "boolean"
  ) {
    return false;
  }

  return value.items.length <= value.page_size
    && value.items.length <= value.total
    && value.has_next_page
      === (value.page * value.page_size < value.total)
    && value.items.every(validateItem);
}

export function validatePMResponse(
  path: string,
  method: string,
  value: unknown,
): boolean {

  const route = path.split("?")[0];

  if (route === "/projects") {

    if (method === "GET") {
      return validatePage(value, validateProject);
    }

    return method === "POST" && validateProject(value);
  }

  if (route === "/projects/convert") {
    return method === "POST" && validateProject(value);
  }

  if (route === "/staff") {
    return method === "GET"
      && validatePage(value, validateStaff);
  }

  const parts = route.split("/").filter(Boolean);

  if (parts[0] !== "projects" || !validId(parts[1])) {
    return false;
  }

  const projectId = parts[1];

  if (parts.length === 2) {
    return ["GET", "PATCH"].includes(method)
      && validateProject(value)
      && record(value)
      && value.id === projectId;
  }

  const resource = parts[2];

  if (resource === "progress") {
    return parts.length === 3
      && method === "GET"
      && validateProgress(value);
  }

  const validators: Record<
    string,
    (value: unknown) => boolean
  > = {
    tasks: validateTask,
    milestones: validateMilestone,
    members: validateMember,
    activities: validateActivity,
  };

  const validator = validators[resource];

  if (!validator) return false;

  const validateScoped = (item: unknown) =>
    validator(item)
    && record(item)
    && item.project_id === projectId;

  if (parts.length === 3) {

    if (method === "GET") {
      return validatePage(value, validateScoped);
    }

    return method === "POST"
      && resource !== "activities"
      && validateScoped(value);
  }

  if (!validId(parts[3])) return false;

  if (parts.length === 5) {

    if (
      resource !== "tasks"
      || parts[4] !== "progress"
      || method !== "PATCH"
    ) {
      return false;
    }

  } else if (parts.length !== 4) {
    return false;
  }

  if (
    method === "DELETE"
    && resource === "members"
    && parts.length === 4
  ) {
    return value === undefined;
  }

  if (
    !["GET", "PATCH"].includes(method)
    || resource === "activities"
    || (resource === "members" && method !== "PATCH")
  ) {
    return false;
  }

  const identifier =
    resource === "members" ? "staff_id" : "id";

  return validateScoped(value)
    && record(value)
    && value[identifier] === parts[3];
}
