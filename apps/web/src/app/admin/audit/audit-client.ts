import "server-only";

import { cookies } from "next/headers";

import {
  auditQuery,
  validatePage,
  validateEvent,
  validId,
} from "./audit-validation";

import type {
  AuditEvent,
  AuditPage,
  AuditFilters,
  AuditResult,
} from "./audit-validation";

const API_URL = (
  process.env.SHOLIT_API_URL
  || "http://localhost:8000"
).replace(/[/]+$/, "");

async function request<T>(
  path: string,
  validate: (value: unknown) => value is T,
): Promise<AuditResult<T>> {
  try {
    const store = await cookies();
    const token = store.get("sholit_admin_session")?.value;

    if (!token) {
      return {
        status: "unauthenticated",
        message: "Please sign in again.",
      };
    }

    const response = await fetch(
      API_URL + "/api/v1/admin/audit/events" + path,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      },
    );

    if (response.status === 401) {
      return {
        status: "unauthenticated",
        message: "Please sign in again.",
      };
    }

    if (response.status === 403) {
      return {
        status: "forbidden",
        message: "Administrator access is required.",
      };
    }

    if (response.status === 404) {
      return {
        status: "not_found",
        message: "Audit event was not found.",
      };
    }

    if (response.status === 422) {
      return {
        status: "invalid",
        message: "Review the selected audit filters.",
      };
    }

    if (response.ok) {
      const data: unknown = await response.json();

      if (validate(data)) {
        return { status: "success", data };
      }
    }
  } catch {
    // Do not expose tokens or internal errors.
  }

  return {
    status: "unavailable",
    message: "Audit history is temporarily unavailable.",
  };
}

export function loadAuditEvents(filters: AuditFilters) {
  return request<AuditPage>(
    "?" + auditQuery(filters, true),
    (value): value is AuditPage =>
      validatePage(value)
      && value.page === filters.page
      && value.page_size === filters.page_size,
  );
}

export function loadAuditEvent(id: string): Promise<AuditResult<AuditEvent>> {
  if (!validId(id)) {
    return Promise.resolve({
      status: "invalid",
      message: "Invalid audit event identifier.",
    });
  }

  return request<AuditEvent>(
    "/" + encodeURIComponent(id.toLowerCase()),
    (value): value is AuditEvent =>
      validateEvent(value)
      && value.id.toLowerCase() === id.toLowerCase(),
  );
}
