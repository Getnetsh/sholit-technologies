export const PROJECT_STATUSES = [
  "planning",
  "in_progress",
  "on_hold",
  "under_review",
  "completed",
  "cancelled",
] as const;

export const TASK_STATUSES = [
  "todo",
  "in_progress",
  "in_review",
  "done",
  "blocked",
  "cancelled",
] as const;

export const MILESTONE_STATUSES = [
  "pending",
  "in_progress",
  "completed",
  "cancelled",
] as const;

export const PRIORITIES = [
  "low",
  "medium",
  "high",
  "urgent",
] as const;

export const PROJECT_ROLES = [
  "manager",
  "developer",
  "designer",
  "tester",
  "member",
  "viewer",
] as const;

export type ProjectStatus =
  typeof PROJECT_STATUSES[number];

export type TaskStatus =
  typeof TASK_STATUSES[number];

export type MilestoneStatus =
  typeof MILESTONE_STATUSES[number];

export type Priority =
  typeof PRIORITIES[number];

export type ProjectRole =
  typeof PROJECT_ROLES[number];

export const PROJECT_LABELS: Record<ProjectStatus, string> = {
  planning: "Planning",
  in_progress: "In progress",
  on_hold: "On hold",
  under_review: "Under review",
  completed: "Completed",
  cancelled: "Cancelled",
};

export interface ManagedProject {
  id: string;
  lead_id: string | null;
  customer_id: string | null;
  name: string;
  description: string | null;
  status: ProjectStatus;
  priority: Priority;
  created_by: string;
  start_date: string | null;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectTask {
  id: string;
  project_id: string;
  milestone_id: string | null;
  assignee_id: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  estimated_minutes: number | null;
  start_date: string | null;
  due_date: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ProjectMilestone {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: MilestoneStatus;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectMember {
  project_id: string;
  staff_id: string;
  project_role: ProjectRole;
  added_by: string;
  joined_at: string;
}

export interface ProjectActivity {
  id: string;
  project_id: string;
  actor_id: string | null;
  activity_type: string;
  description: string;
  created_at: string;
}

export interface PMStaff {
  id: string;
  email: string;
  role: "super_admin" | "admin" | "support_manager" | "employee";
}

export interface ProjectProgress {
  total_tasks: number;
  completed_tasks: number;
  cancelled_tasks: number;
  overdue_tasks: number;
  completion_rate: number;
}

export interface PMPage<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
  has_next_page: boolean;
}

export interface ProjectFilters {
  status?: ProjectStatus;
  priority?: Priority;
  search?: string;
  page?: number;
  page_size?: number;
}

export interface TaskFilters {
  status?: TaskStatus;
  priority?: Priority;
  assignee_id?: string;
  milestone_id?: string;
  search?: string;
  page?: number;
  page_size?: number;
}

export interface ProjectCreate {
  name: string;
  description?: string | null;
  customer_id?: string | null;
  priority?: Priority;
  start_date?: string | null;
  due_date?: string | null;
}

export type ProjectUpdate =
  Partial<Omit<ProjectCreate, "customer_id">>
  & { status?: ProjectStatus };

export interface LeadConversion {
  lead_id: string;
  name?: string | null;
  description?: string | null;
  start_date?: string | null;
  due_date?: string | null;
}

export interface TaskCreate {
  title: string;
  description?: string | null;
  milestone_id?: string | null;
  assignee_id?: string | null;
  priority?: Priority;
  estimated_minutes?: number | null;
  start_date?: string | null;
  due_date?: string | null;
}

export type TaskUpdate =
  Partial<TaskCreate> & { status?: TaskStatus };

export interface MilestoneCreate {
  title: string;
  description?: string | null;
  due_date?: string | null;
}

export type MilestoneUpdate =
  Partial<MilestoneCreate> & { status?: MilestoneStatus };

export interface MemberCreate {
  staff_id: string;
  project_role: ProjectRole;
}

export type PMErrorStatus =
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "invalid"
  | "unavailable";

export type PMResult<T> =
  | { status: "success"; data: T }
  | { status: PMErrorStatus; message: string };

export function validId(value: unknown): value is string {
  return typeof value === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function validCount(value: unknown): value is number {
  return typeof value === "number"
    && Number.isSafeInteger(value)
    && value >= 0;
}
