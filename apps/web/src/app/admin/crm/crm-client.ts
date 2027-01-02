import "server-only";

import {
  validateCRMResponse,
} from "./crm-validation";

import { cookies } from "next/headers";

import type {
  ActivityCreate,
  CRMErrorStatus,
  CRMPage,
  CRMResult,
  CRMSummary,
  Customer,
  Lead,
  LeadActivity,
  LeadCreate,
  LeadDetail,
  LeadFilters,
  LeadUpdate,
  StaffMember,
} from "./crm-types";

const PREFIX = "/api/v1/admin/crm";

function getApiUrl(): string {
  return (
    process.env.SHOLIT_API_URL || "http://localhost:8000"
  ).replace(/\/+$/, "");
}

type CRMMethod = "GET" | "POST" | "PATCH";

const errorMessages: Record<CRMErrorStatus, string> = {
  unauthenticated: "Please sign in again.",
  forbidden: "You do not have permission for this operation.",
  not_found: "The requested CRM record was not found.",
  conflict: "This operation conflicts with the current lead status.",
  invalid: "Please check the submitted information.",
  unavailable: "The CRM service is temporarily unavailable.",
};

function failure<T>(
  status: CRMErrorStatus,
): CRMResult<T> {
  return {
    status,
    message: errorMessages[status],
  };
}

function statusFor(code: number): CRMErrorStatus {
  switch (code) {
    case 401:
      return "unauthenticated";
    case 403:
      return "forbidden";
    case 404:
      return "not_found";
    case 409:
      return "conflict";
    case 400:
    case 422:
      return "invalid";
    default:
      return "unavailable";
  }
}

async function crmRequest<T>(
  path: string,
  method: CRMMethod = "GET",
  body?: unknown,
): Promise<CRMResult<T>> {
  try {
    const cookieStore = await cookies();

    const token = cookieStore.get(
      "sholit_admin_session",
    )?.value;

    if (!token) {
      return failure("unauthenticated");
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    };

    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(
      `${getApiUrl()}${PREFIX}${path}`,
      {
        method,
        headers,
        body: body === undefined
          ? undefined
          : JSON.stringify(body),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      },
    );

    if (!response.ok) {
      return failure(statusFor(response.status));
    }

    const data: unknown = await response.json();

    if (
      typeof data !== "object"
      || data === null
      || Array.isArray(data)
    ) {
      return failure("unavailable");
    }

    if (!validateCRMResponse(path, method, data)) {
      return failure("unavailable");
    }

    return { status: "success", data: data as T };
  } catch {
    return failure("unavailable");
  }
}

function queryString(
  values: Record<
    string,
    string | number | boolean | undefined
  >,
): string {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }

  const query = params.toString();

  return query ? `?${query}` : "";
}

export async function loadCRMSummary() {
  return crmRequest<CRMSummary>("/summary");
}

export async function loadLeads(
  filters: LeadFilters = {},
) {
  return crmRequest<CRMPage<Lead>>(
    "/leads" + queryString({ ...filters }),
  );
}

export async function loadLead(id: string) {
  return crmRequest<LeadDetail>(
    `/leads/${encodeURIComponent(id)}`,
  );
}

export async function loadCustomers(
  page = 1,
  pageSize = 25,
  search?: string,
) {
  return crmRequest<CRMPage<Customer>>(
    "/customers" + queryString({
      page,
      page_size: pageSize,
      search,
    }),
  );
}

export async function loadCustomer(id: string) {
  return crmRequest<Customer>(
    `/customers/${encodeURIComponent(id)}`,
  );
}

export async function loadLeadActivities(
  leadId: string,
  page = 1,
  pageSize = 25,
) {
  return crmRequest<CRMPage<LeadActivity>>(
    `/leads/${encodeURIComponent(leadId)}/activities`
    + queryString({
      page,
      page_size: pageSize,
    }),
  );
}

export async function loadStaff(
  page = 1,
  pageSize = 25,
) {
  return crmRequest<CRMPage<StaffMember>>(
    "/staff" + queryString({
      page,
      page_size: pageSize,
    }),
  );
}

export async function createLead(
  payload: LeadCreate,
) {
  return crmRequest<LeadDetail>(
    "/leads",
    "POST",
    payload,
  );
}

export async function updateLead(
  id: string,
  payload: LeadUpdate,
) {
  return crmRequest<Lead>(
    `/leads/${encodeURIComponent(id)}`,
    "PATCH",
    payload,
  );
}

export async function assignLead(
  id: string,
  staffId: string | null,
) {
  return crmRequest<Lead>(
    `/leads/${encodeURIComponent(id)}/assignment`,
    "PATCH",
    { assigned_to: staffId },
  );
}

export async function createActivity(
  leadId: string,
  payload: ActivityCreate,
) {
  return crmRequest<LeadActivity>(
    `/leads/${encodeURIComponent(leadId)}/activities`,
    "POST",
    payload,
  );
}
