export const metricKeys = [
  "total_customers",
  "total_leads",
  "open_leads",
  "won_leads",
  "lost_leads",
  "unassigned_open_leads",
  "overdue_follow_ups",
  "total_projects",
  "active_projects",
  "completed_projects",
  "cancelled_projects",
  "overdue_projects",
  "total_tasks",
  "completed_tasks",
  "cancelled_tasks",
  "overdue_tasks",
  "blocked_tasks",
  "total_milestones",
  "completed_milestones",
] as const;

export type Metrics =
  Record<typeof metricKeys[number], number> & {
    conversion_rate: number;
    completion_rate: number;
    generated_at: string;
    timezone: "UTC";
  };

export interface Usage {
  scope: "current_process";
  started_at: string;
  generated_at: string;
  generation_attempts: number;
  successful_generations: number;
  status_counts: Record<string, number>;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  attempts_with_reported_usage: number;
}

export interface Recommendation {
  summary: string;
  risk: "low" | "medium" | "high";
  next_actions: string[];
  suggested_priority?: string;
  qualification?: string;
  suggested_tasks?: string[];
  suggested_milestones?: string[];
}

export type AnalysisKind =
  "business" | "lead" | "project";

export interface Analysis {
  source: "rules" | "ai";
  recommendation: Recommendation;
  requires_human_review: true;
  metrics?: Metrics;
}

export type AIResult<T> =
  | { status: "success"; data: T }
  | {
      status: "unauthenticated" | "forbidden"
        | "invalid" | "unavailable" | "not_found";
      message: string;
    };

export function record(
  value: unknown,
): value is Record<string, unknown> {
  return value !== null
    && typeof value === "object"
    && !Array.isArray(value);
}

function count(value: unknown): value is number {
  return typeof value === "number"
    && Number.isSafeInteger(value)
    && value >= 0;
}

function timestamp(value: unknown): boolean {
  return typeof value === "string"
    && /(?:Z|[+-][0-9]{2}:[0-9]{2})$/.test(value)
    && Number.isFinite(Date.parse(value));
}

function rate(
  value: unknown,
  numerator: number,
  denominator: number,
): boolean {
  const expected = denominator
    ? numerator / denominator * 100
    : 0;

  return typeof value === "number"
    && Number.isFinite(value)
    && value >= 0
    && value <= 100
    && Math.abs(value - expected) <= 0.005001;
}

export function validId(value: unknown): boolean {
  return typeof value === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function validateMetrics(
  value: unknown,
): value is Metrics {

  if (
    !record(value)
    || !metricKeys.every(key => count(value[key]))
    || value.timezone !== "UTC"
    || !timestamp(value.generated_at)
  ) return false;

  const m = value as unknown as Metrics;

  return m.open_leads + m.won_leads + m.lost_leads
      === m.total_leads
    && m.unassigned_open_leads <= m.open_leads
    && m.overdue_follow_ups <= m.open_leads
    && m.active_projects + m.completed_projects
      + m.cancelled_projects === m.total_projects
    && m.overdue_projects <= m.active_projects
    && m.completed_tasks + m.cancelled_tasks
      <= m.total_tasks
    && m.overdue_tasks <= m.total_tasks
      - m.completed_tasks - m.cancelled_tasks
    && m.blocked_tasks <= m.total_tasks
      - m.completed_tasks - m.cancelled_tasks
    && m.completed_milestones <= m.total_milestones
    && rate(
      m.conversion_rate,
      m.won_leads,
      m.total_leads,
    )
    && rate(
      m.completion_rate,
      m.completed_tasks,
      m.total_tasks - m.cancelled_tasks,
    );
}

export function validateUsage(
  value: unknown,
): value is Usage {

  if (
    !record(value)
    || value.scope !== "current_process"
    || !timestamp(value.started_at)
    || !timestamp(value.generated_at)
    || !record(value.status_counts)
    || !Object.values(value.status_counts).every(count)
  ) return false;

  const keys = [
    "generation_attempts",
    "successful_generations",
    "input_tokens",
    "output_tokens",
    "total_tokens",
    "attempts_with_reported_usage",
  ];

  if (!keys.every(key => count(value[key]))) {
    return false;
  }

  const u = value as unknown as Usage;

  return u.input_tokens + u.output_tokens
      === u.total_tokens
    && Object.values(u.status_counts).reduce(
      (sum, n) => sum + n, 0,
    ) === u.generation_attempts
    && (u.status_counts.success || 0)
      === u.successful_generations
    && u.attempts_with_reported_usage
      <= u.generation_attempts;
}

function text(value: unknown, limit: number): boolean {
  return typeof value === "string"
    && value.trim().length > 0
    && value.length <= limit;
}

function texts(value: unknown, limit: number): boolean {
  return Array.isArray(value)
    && value.length >= 1
    && value.length <= limit
    && value.every(item => text(item, 400));
}

export function validateAnalysis(
  value: unknown,
  kind: AnalysisKind,
): value is Analysis {

  if (
    !record(value)
    || !["rules", "ai"].some(s => s === value.source)
    || value.requires_human_review !== true
    || !record(value.recommendation)
  ) return false;

  const r = value.recommendation;

  if (
    !text(r.summary, 800)
    || !["low", "medium", "high"].some(
      item => item === r.risk,
    )
    || !texts(r.next_actions, 5)
  ) return false;

  if (kind === "business") {
    return validateMetrics(value.metrics);
  }

  if (kind === "lead") {
    return ["low", "medium", "high", "urgent"].some(
      item => item === r.suggested_priority,
    )
    && [
      "unassessed", "needs_follow_up",
      "qualified", "closed",
    ].some(item => item === r.qualification);
  }

  return kind === "project"
    && texts(r.suggested_tasks, 6)
    && texts(r.suggested_milestones, 4);
}
