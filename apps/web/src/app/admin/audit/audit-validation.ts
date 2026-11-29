export const CATEGORIES = [
  "authentication", "administration", "crm", "projects",
  "ai", "content", "careers", "security",
] as const;

export const OUTCOMES = [
  "success", "failure", "denied",
] as const;

export const ROLES = [
  "super_admin", "admin", "support_manager",
  "content_editor", "hr_manager", "employee",
  "customer", "anonymous", "system", "unknown",
] as const;

export const ACTIONS = [
  "created", "updated", "deleted", "assigned",
  "unassigned", "status_changed", "role_changed",
  "converted", "published", "unpublished",
  "login", "logout", "password_reset",
  "access_requested", "analysis_requested",
  "analysis_completed", "exported", "viewed",
] as const;

export const ENTITIES = [
  "account", "session", "lead", "customer",
  "lead_activity", "project", "task", "milestone",
  "project_member", "content_entry", "job_application",
  "resume", "submission", "ai_analysis",
  "business_insights", "audit_events", "system",
] as const;

export type Category = typeof CATEGORIES[number];
export type Outcome = typeof OUTCOMES[number];

export interface AuditEvent {
  id: string;
  actor_id: string | null;
  actor_role: typeof ROLES[number];
  category: Category;
  action: typeof ACTIONS[number];
  entity_type: typeof ENTITIES[number];
  entity_id: string | null;
  outcome: Outcome;
  request_id: string;
  created_at: string;
}

export interface AuditPage {
  items: AuditEvent[];
  page: number;
  page_size: number;
  total: number;
  has_next_page: boolean;
}

export interface AuditFilters {
  category?: string;
  outcome?: string;
  action?: string;
  entity_type?: string;
  actor_role?: string;
  actor_id?: string;
  entity_id?: string;
  request_id?: string;
  start?: string;
  end?: string;
  page: number;
  page_size: number;
}

export type RawFilters = Record<
  string, string | string[] | undefined
>;

export type AuditResult<T> =
  | { status: "success"; data: T }
  | {
      status: "unauthenticated" | "forbidden"
        | "invalid" | "not_found" | "unavailable";
      message: string;
    };

export const validId = (value: unknown): value is string =>
  typeof value === "string"
  && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object"
    && value !== null
    && !Array.isArray(value);
}

function includes(
  values: readonly string[],
  value: unknown,
): value is string {
  return typeof value === "string" && values.includes(value);
}

function count(value: unknown): value is number {
  return typeof value === "number"
    && Number.isSafeInteger(value)
    && value >= 0;
}

export function validTimestamp(value: unknown): value is string {
  if (
    typeof value !== "string"
    || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
  ) {
    return false;
  }

  return Number.isFinite(Date.parse(value))
    && validDate(value.slice(0, 10))
    && Number(value.slice(11, 13)) < 24
    && Number(value.slice(14, 16)) < 60
    && Number(value.slice(17, 19)) < 60;
}

export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(value + "T00:00:00Z");

  return Number.isFinite(date.getTime())
    && date.toISOString().slice(0, 10) === value
    && value.slice(0, 4) !== "0000";
}

export function validateEvent(value: unknown): value is AuditEvent {
  if (!object(value)) return false;

  if (
    !validId(value.id)
    || !validId(value.request_id)
    || !(value.actor_id === null || validId(value.actor_id))
    || !(value.entity_id === null || validId(value.entity_id))
    || !includes(ROLES, value.actor_role)
    || !includes(CATEGORIES, value.category)
    || !includes(ACTIONS, value.action)
    || !includes(ENTITIES, value.entity_type)
    || !includes(OUTCOMES, value.outcome)
    || !validTimestamp(value.created_at)
  ) {
    return false;
  }

  const unidentified = [
    "anonymous", "system", "unknown",
  ].includes(value.actor_role);

  return unidentified
    ? value.actor_id === null
    : validId(value.actor_id);
}

export function validatePage(value: unknown): value is AuditPage {
  if (!object(value)) return false;

  if (
    !Array.isArray(value.items)
    || !value.items.every(validateEvent)
    || !count(value.page)
    || value.page < 1
    || value.page > 10000
    || !count(value.page_size)
    || value.page_size < 1
    || value.page_size > 100
    || !count(value.total)
    || typeof value.has_next_page !== "boolean"
  ) {
    return false;
  }

  const offset = (value.page - 1) * value.page_size;

  return value.items.length <= value.page_size
    && value.items.length <= Math.max(0, value.total - offset)
    && new Set(value.items.map(item => item.id)).size === value.items.length
    && value.has_next_page === (
      value.page * value.page_size < value.total
    );
}

export function normalizeFilters(raw: RawFilters): AuditFilters {
  const filters: AuditFilters = {
    page: 1,
    page_size: 25,
  };

  const allowed = {
    category: CATEGORIES,
    outcome: OUTCOMES,
    action: ACTIONS,
    entity_type: ENTITIES,
    actor_role: ROLES,
  } as const;

  for (const key of Object.keys(allowed) as (keyof typeof allowed)[]) {
    const value = raw[key];

    if (includes(allowed[key], value)) {
      filters[key] = value;
    }
  }

  for (const key of [
    "actor_id", "entity_id", "request_id",
  ] as const) {
    const value = raw[key];

    if (validId(value)) {
      filters[key] = value.toLowerCase();
    }
  }

  if (
    typeof raw.start === "string"
    && validDate(raw.start)
  ) {
    filters.start = raw.start + "T00:00:00Z";
  }

  if (
    typeof raw.end === "string"
    && validDate(raw.end)
  ) {
    filters.end = raw.end + "T00:00:00Z";
  }

  if (
    typeof raw.page === "string"
    && /^\d+$/.test(raw.page)
  ) {
    const page = Number(raw.page);

    if (Number.isSafeInteger(page) && page >= 1 && page <= 10000) {
      filters.page = page;
    }
  }

  if (
    typeof raw.page_size === "string"
    && ["25", "50", "100"].includes(raw.page_size)
  ) {
    filters.page_size = Number(raw.page_size);
  }

  return filters;
}

export function auditQuery(
  filters: AuditFilters,
  forApi = false,
): string {
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === "") continue;

    const serialized = !forApi && ["start", "end"].includes(key)
      ? String(value).slice(0, 10)
      : String(value);

    query.set(key, serialized);
  }

  return query.toString();
}

function csvCell(value: unknown): string {
  let text = value === null || value === undefined
    ? ""
    : String(value);

  // Prevent spreadsheet formula interpretation.
  if (/^[\s]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) {
    text = "'" + text;
  }

  return '"' + text.replaceAll('"', '""') + '"';
}

export function buildAuditCsv(items: AuditEvent[]): string {
  const keys: (keyof AuditEvent)[] = [
    "id", "created_at", "category", "action", "outcome",
    "actor_id", "actor_role", "entity_type",
    "entity_id", "request_id",
  ];

  const rows = [
    keys.map(csvCell).join(","),
    ...items.map(
      item => keys.map(key => csvCell(item[key])).join(","),
    ),
  ];

  return rows.join("\r\n") + "\r\n";
}
