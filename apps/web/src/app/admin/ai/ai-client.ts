import "server-only";

import { cookies } from "next/headers";

import {
  validId,
  validateMetrics,
  validateUsage,
  validateAnalysis,
} from "./ai-validation";

import type {
  Metrics,
  Usage,
  Analysis,
  AnalysisKind,
  AIResult,
} from "./ai-validation";

const API_URL = (
  process.env.SHOLIT_API_URL
  || "http://localhost:8000"
).replace(/[/]+$/, "");

async function request<T>(
  path: string,
  validate: (value: unknown) => value is T,
  payload?: { use_external_ai: boolean },
): Promise<AIResult<T>> {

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
      API_URL + "/api/v1/admin/ai" + path,
      {
        method: payload ? "POST" : "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          ...(payload
            ? { "Content-Type": "application/json" }
            : {}),
        },
        body: payload
          ? JSON.stringify(payload)
          : undefined,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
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
        message: "You do not have permission for this operation.",
      };
    }

    if (response.status === 404) {
      return {
        status: "not_found",
        message: "The requested record is not accessible.",
      };
    }

    if (response.ok) {
      const data: unknown = await response.json();

      if (validate(data)) {
        return { status: "success", data };
      }
    }

  } catch {
    // Never expose internal errors or authorization tokens.
  }

  return {
    status: "unavailable",
    message: "AI intelligence is temporarily unavailable.",
  };
}

export function loadMetrics() {
  return request<Metrics>(
    "/insights", validateMetrics,
  );
}

export function loadUsage() {
  return request<Usage>(
    "/usage", validateUsage,
  );
}

export function analyze(
  kind: AnalysisKind,
  id: string,
  external: boolean,
): Promise<AIResult<Analysis>> {

  if (
    !["business", "lead", "project"].includes(kind)
    || typeof external !== "boolean"
    || (kind !== "business" && !validId(id))
  ) {
    return Promise.resolve({
      status: "invalid",
      message: "Invalid analysis request.",
    });
  }

  const path = kind === "business"
    ? "/insights/analyze"
    : kind === "lead"
      ? `/crm/leads/${encodeURIComponent(id)}/analyze`
      : `/projects/${encodeURIComponent(id)}/plan`;

  return request<Analysis>(
    path,
    (value): value is Analysis =>
      validateAnalysis(value, kind),
    { use_external_ai: external },
  );
}
