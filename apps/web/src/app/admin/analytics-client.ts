import "server-only";

import { cookies } from "next/headers";

export type AnalyticsTotals = {
  inquiries: number;
  contact_messages: number;
  project_requests: number;
  job_applications: number;
  published_projects: number;
  published_articles: number;
  active_vacancies: number;
};

export type AnalyticsActivity = {
  period: string;
  inquiries: number;
  contact_messages: number;
  project_requests: number;
  job_applications: number;
};

export type AnalyticsResponse = {
  totals: AnalyticsTotals;
  daily_activity: AnalyticsActivity[];
  monthly_activity: AnalyticsActivity[];
  generated_at: string;
  timezone: "UTC";
};

export type AnalyticsResult =
  | { status: "success"; data: AnalyticsResponse }
  | { status: "unauthenticated"; message: string }
  | { status: "forbidden"; message: string }
  | { status: "unavailable"; message: string };

const totalKeys = [
  "inquiries",
  "contact_messages",
  "project_requests",
  "job_applications",
  "published_projects",
  "published_articles",
  "active_vacancies",
] as const;

const activityKeys = [
  "inquiries",
  "contact_messages",
  "project_requests",
  "job_applications",
] as const;

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isCount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function isValidDate(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function isActivity(
  value: unknown,
): value is AnalyticsActivity {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isValidDate(value.period) &&
    activityKeys.every((key) => isCount(value[key])) &&
    Number(value.inquiries) ===
      Number(value.contact_messages) +
      Number(value.project_requests)
  );
}

function validPeriods(
  value: unknown,
  length: number,
  monthly: boolean,
): value is AnalyticsActivity[] {
  if (
    !Array.isArray(value) ||
    value.length !== length ||
    !value.every(isActivity)
  ) {
    return false;
  }

  return value.every((item, index) => {
    if (monthly && !item.period.endsWith("-01")) {
      return false;
    }

    if (index === 0) {
      return true;
    }

    const previous = new Date(
      `${value[index - 1].period}T00:00:00Z`,
    );

    if (monthly) {
      previous.setUTCMonth(previous.getUTCMonth() + 1);
    } else {
      previous.setUTCDate(previous.getUTCDate() + 1);
    }

    return (
      previous.toISOString().slice(0, 10) ===
      item.period
    );
  });
}

function isAnalyticsResponse(
  value: unknown,
): value is AnalyticsResponse {
  if (!isRecord(value)) {
    return false;
  }

  const totals = value.totals;

  if (
    !isRecord(totals) ||
    !totalKeys.every((key) => isCount(totals[key]))
  ) {
    return false;
  }

  return (
    Number(totals.inquiries) ===
      Number(totals.contact_messages) +
      Number(totals.project_requests) &&
    validPeriods(value.daily_activity, 30, false) &&
    validPeriods(value.monthly_activity, 12, true) &&
    typeof value.generated_at === "string" &&
    Number.isFinite(Date.parse(value.generated_at)) &&
    value.timezone === "UTC"
  );
}

export async function loadAnalytics(): Promise<AnalyticsResult> {
  const token = (await cookies())
    .get("sholit_admin_session")?.value;

  if (!token) {
    return {
      status: "unauthenticated",
      message: "Please sign in to view analytics.",
    };
  }

  try {
    const url = new URL(
      "/api/v1/admin/analytics",
      process.env.SHOLIT_API_URL ??
        "http://localhost:8000",
    );

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });

    if (response.status === 401) {
      return {
        status: "unauthenticated",
        message: "Your session expired. Sign in again.",
      };
    }

    if (response.status === 403) {
      return {
        status: "forbidden",
        message: "Your role does not allow analytics access.",
      };
    }

    if (!response.ok) {
      return {
        status: "unavailable",
        message: "Business analytics are temporarily unavailable.",
      };
    }

    const data: unknown = await response.json();

    if (!isAnalyticsResponse(data)) {
      return {
        status: "unavailable",
        message: "The analytics response could not be validated.",
      };
    }

    return {
      status: "success",
      data,
    };
  } catch {
    return {
      status: "unavailable",
      message: "Business analytics are temporarily unavailable.",
    };
  }
}
