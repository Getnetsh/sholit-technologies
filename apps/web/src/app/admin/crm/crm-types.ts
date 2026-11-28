export const LEAD_STATUSES = [
  "new",
  "contacted",
  "qualified",
  "proposal_sent",
  "negotiation",
  "won",
  "lost",
] as const;

export const LEAD_PRIORITIES = [
  "low",
  "medium",
  "high",
  "urgent",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export type LeadPriority = (typeof LEAD_PRIORITIES)[number];

export type CRMRole =
  | "super_admin"
  | "admin"
  | "support_manager";

export type ActivityType =
  | "note"
  | "call"
  | "email"
  | "meeting"
  | "follow_up";

export const STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  proposal_sent: "Proposal sent",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

export const LEAD_TRANSITIONS: Record<
  LeadStatus,
  readonly LeadStatus[]
> = {
  new: ["contacted", "lost"],
  contacted: ["qualified", "lost"],
  qualified: ["proposal_sent", "lost"],
  proposal_sent: ["negotiation", "lost"],
  negotiation: ["won", "lost"],
  won: [],
  lost: [],
};

export interface Customer {
  id: string;
  name: string;
  email: string;
  company: string | null;
  telephone: string | null;
  created_at: string;
  updated_at: string;
}

export interface Lead {
  id: string;
  submission_id: string | null;
  customer_id: string | null;
  title: string;
  status: LeadStatus;
  priority: LeadPriority;
  assigned_to: string | null;
  next_follow_up_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeadDetail extends Lead {
  customer: Customer | null;
  source_kind: "contact" | "project" | null;
}

export interface LeadActivity {
  id: string;
  lead_id: string;
  actor_id: string | null;
  activity_type: string;
  description: string;
  created_at: string;
}

export interface StaffMember {
  id: string;
  email: string;
  role: CRMRole;
}

export interface CRMPage<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
  has_next_page: boolean;
}

export interface CRMSummary {
  total_leads: number;
  total_customers: number;
  open_leads: number;
  won_leads: number;
  lost_leads: number;
  unassigned_leads: number;
  overdue_follow_ups: number;
  conversion_rate: number;
  pipeline: Record<LeadStatus, number>;
  generated_at: string;
  timezone: "UTC";
}

export interface CustomerCreate {
  name: string;
  email: string;
  company?: string | null;
  telephone?: string | null;
}

export interface LeadCreate {
  title: string;
  customer_id?: string | null;
  customer?: CustomerCreate | null;
  priority?: LeadPriority;
  next_follow_up_at?: string | null;
}

export interface LeadUpdate {
  title?: string;
  status?: LeadStatus;
  priority?: LeadPriority;
  next_follow_up_at?: string | null;
}

export interface ActivityCreate {
  activity_type: ActivityType;
  description: string;
}

export interface LeadFilters {
  status?: LeadStatus;
  priority?: LeadPriority;
  customer_id?: string;
  assigned_to?: string;
  unassigned?: boolean;
  search?: string;
  page?: number;
  page_size?: number;
}

export type CRMErrorStatus =
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "invalid"
  | "unavailable";

export type CRMResult<T> =
  | {
      status: "success";
      data: T;
    }
  | {
      status: CRMErrorStatus;
      message: string;
    };
