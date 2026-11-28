import {
  LEAD_STATUSES,
  LEAD_PRIORITIES,
} from "./crm-types";

type RecordValue = Record<string, unknown>;

function record(value: unknown): value is RecordValue {
  return typeof value === "object"
    && value !== null
    && !Array.isArray(value);
}

function count(value: unknown): value is number {
  return typeof value === "number"
    && Number.isSafeInteger(value)
    && value >= 0;
}

function text(value: unknown): value is string {
  return typeof value === "string";
}

function nullableText(value: unknown): boolean {
  return value === null || text(value);
}

export function validUUID(
  value: unknown,
): value is string {
  return typeof value === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function nullableUUID(value: unknown): boolean {
  return value === null || validUUID(value);
}

function timestamp(value: unknown): boolean {
  return typeof value === "string"
    && /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
    && Number.isFinite(Date.parse(value));
}

export function validateCustomer(
  value: unknown,
): boolean {
  return record(value)
    && validUUID(value.id)
    && text(value.name)
    && text(value.email)
    && nullableText(value.company)
    && nullableText(value.telephone)
    && timestamp(value.created_at)
    && timestamp(value.updated_at);
}

export function validateLead(
  value: unknown,
): boolean {
  return record(value)
    && validUUID(value.id)
    && nullableUUID(value.submission_id)
    && nullableUUID(value.customer_id)
    && nullableUUID(value.assigned_to)
    && text(value.title)
    && LEAD_STATUSES.some(
      (status) => status === value.status,
    )
    && LEAD_PRIORITIES.some(
      (priority) => priority === value.priority,
    )
    && (
      value.next_follow_up_at === null
      || timestamp(value.next_follow_up_at)
    )
    && timestamp(value.created_at)
    && timestamp(value.updated_at);
}

export function validateLeadDetail(
  value: unknown,
): boolean {
  return record(value)
    && validateLead(value)
    && (
      (
        value.customer === null
        && value.customer_id === null
      )
      || (
        record(value.customer)
        && validateCustomer(value.customer)
        && value.customer.id === value.customer_id
      )
    )
    && (
      value.source_kind === null
      || value.source_kind === "contact"
      || value.source_kind === "project"
    );
}

export function validateActivity(
  value: unknown,
): boolean {
  return record(value)
    && validUUID(value.id)
    && validUUID(value.lead_id)
    && nullableUUID(value.actor_id)
    && text(value.activity_type)
    && text(value.description)
    && timestamp(value.created_at);
}

export function validateStaff(
  value: unknown,
): boolean {
  return record(value)
    && validUUID(value.id)
    && text(value.email)
    && (
      value.role === "super_admin"
      || value.role === "admin"
      || value.role === "support_manager"
    );
}

export function validatePage(
  value: unknown,
  validateItem: (item: unknown) => boolean,
): boolean {
  if (
    !record(value)
    || !Array.isArray(value.items)
    || !count(value.page)
    || value.page < 1
    || !count(value.page_size)
    || value.page_size < 1
    || value.page_size > 100
    || !count(value.total)
    || typeof value.has_next_page !== "boolean"
  ) {
    return false;
  }

  return value.items.length <= value.page_size
    && value.items.every(validateItem);
}

export function validateSummary(
  value: unknown,
): boolean {
  if (
    !record(value)
    || !count(value.total_leads)
    || !count(value.total_customers)
    || !count(value.open_leads)
    || !count(value.won_leads)
    || !count(value.lost_leads)
    || !count(value.unassigned_leads)
    || !count(value.overdue_follow_ups)
    || !record(value.pipeline)
    || typeof value.conversion_rate !== "number"
    || !Number.isFinite(value.conversion_rate)
    || value.conversion_rate < 0
    || value.conversion_rate > 100
    || value.timezone !== "UTC"
    || !timestamp(value.generated_at)
  ) {
    return false;
  }

  let total = 0;

  for (const status of LEAD_STATUSES) {
    const amount = value.pipeline[status];

    if (!count(amount)) return false;

    total += amount;
  }

  const expectedRate = total
    ? value.won_leads / total * 100
    : 0;

  return Number.isSafeInteger(total)
    && total === value.total_leads
    && value.pipeline.won === value.won_leads
    && value.pipeline.lost === value.lost_leads
    && (
      value.open_leads
      + value.won_leads
      + value.lost_leads === total
    )
    && value.unassigned_leads <= total
    && value.overdue_follow_ups <= value.open_leads
    && Math.abs(
      value.conversion_rate - expectedRate,
    ) <= 0.005001;
}

export function validateCRMResponse(
  path: string,
  method: string,
  value: unknown,
): boolean {
  const route = path.split("?")[0];

  if (route === "/summary" && method === "GET") {
    return validateSummary(value);
  }

  if (route === "/leads") {
    return method === "POST"
      ? validateLeadDetail(value)
      : method === "GET"
        && validatePage(value, validateLead);
  }

  if (route === "/customers" && method === "GET") {
    return validatePage(value, validateCustomer);
  }

  if (route === "/staff" && method === "GET") {
    return validatePage(value, validateStaff);
  }

  const customer = route.match(
    /^\/customers\/([^/]+)$/,
  );

  if (customer) {
    return method === "GET"
      && record(value)
      && validateCustomer(value)
      && value.id === customer[1];
  }

  const activities = route.match(
    /^\/leads\/([^/]+)\/activities$/,
  );

  if (activities) {
    const matchingActivity = (item: unknown) =>
      record(item)
      && validateActivity(item)
      && item.lead_id === activities[1];

    return method === "POST"
      ? matchingActivity(value)
      : method === "GET"
        && validatePage(value, matchingActivity);
  }

  const assignment = route.match(
    /^\/leads\/([^/]+)\/assignment$/,
  );

  if (assignment) {
    return method === "PATCH"
      && record(value)
      && validateLead(value)
      && value.id === assignment[1];
  }

  const lead = route.match(
    /^\/leads\/([^/]+)$/,
  );

  if (lead) {
    if (!record(value) || value.id !== lead[1]) {
      return false;
    }

    return method === "PATCH"
      ? validateLead(value)
      : method === "GET"
        && validateLeadDetail(value);
  }

  return false;
}
