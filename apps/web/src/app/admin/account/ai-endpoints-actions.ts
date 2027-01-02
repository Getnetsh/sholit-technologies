"use server";

import { cookies } from "next/headers";
import { apiRequest } from "../../content-api";
import { errorReason } from "../admin-uploads";

export type AIProviderType = "chat_completions" | "responses_api" | "custom_webhook";
export type AIEndpointPurpose = "applicant_matching" | "general";

export interface AIEndpointRecord {
  id: string;
  name: string;
  endpoint_url: string;
  provider_type: AIProviderType;
  model_name: string | null;
  has_api_key: boolean;
  api_key_hint: string | null;
  purpose: AIEndpointPurpose;
  enabled: boolean;
  is_default: boolean;
  timeout_seconds: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AIEndpointCreateInput {
  name: string;
  endpoint_url: string;
  provider_type: AIProviderType;
  model_name?: string | null;
  api_key?: string | null;
  purpose: AIEndpointPurpose;
  enabled: boolean;
  is_default: boolean;
  timeout_seconds: number;
  notes?: string | null;
}

export interface AIEndpointUpdateInput {
  name?: string;
  endpoint_url?: string;
  provider_type?: AIProviderType;
  model_name?: string | null;
  api_key?: string | null;
  clear_api_key?: boolean;
  purpose?: AIEndpointPurpose;
  enabled?: boolean;
  is_default?: boolean;
  timeout_seconds?: number;
  notes?: string | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listAIEndpoints(): Promise<
  { ok: true; items: AIEndpointRecord[] } | { ok: false; error: string }
> {
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) return { ok: false, error: "Please sign in again." };

  const response = await apiRequest(
    "/api/v1/admin/settings/ai-endpoints",
    { headers: { Authorization: `Bearer ${token}` } },
    10000,
  );
  if (!response?.ok) {
    if (response?.status === 403) return { ok: false, error: "Only administrators can manage AI endpoints." };
    return { ok: false, error: "AI endpoint settings are temporarily unavailable." };
  }
  const payload = (await response.json()) as { items: AIEndpointRecord[] };
  return { ok: true, items: payload.items ?? [] };
}

export async function createAIEndpointAction(
  input: AIEndpointCreateInput,
): Promise<{ ok: true; item: AIEndpointRecord } | { ok: false; error: string }> {
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) return { ok: false, error: "Please sign in again." };

  const response = await apiRequest(
    "/api/v1/admin/settings/ai-endpoints",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
    10000,
  );
  if (!response?.ok) {
    return {
      ok: false,
      error: response ? await errorReason(response) : "Could not save the AI endpoint.",
    };
  }
  const item = (await response.json()) as AIEndpointRecord;
  return { ok: true, item };
}

export async function updateAIEndpointAction(
  endpointId: string,
  input: AIEndpointUpdateInput,
): Promise<{ ok: true; item: AIEndpointRecord } | { ok: false; error: string }> {
  if (!UUID_RE.test(endpointId)) {
    return { ok: false, error: "Invalid endpoint identifier." };
  }
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) return { ok: false, error: "Please sign in again." };

  const response = await apiRequest(
    `/api/v1/admin/settings/ai-endpoints/${endpointId}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
    10000,
  );
  if (!response?.ok) {
    return {
      ok: false,
      error: response ? await errorReason(response) : "Could not update the AI endpoint.",
    };
  }
  const item = (await response.json()) as AIEndpointRecord;
  return { ok: true, item };
}

export async function deleteAIEndpointAction(
  endpointId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!UUID_RE.test(endpointId)) {
    return { ok: false, error: "Invalid endpoint identifier." };
  }
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) return { ok: false, error: "Please sign in again." };

  const response = await apiRequest(
    `/api/v1/admin/settings/ai-endpoints/${endpointId}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    },
    10000,
  );
  if (!response?.ok) {
    return {
      ok: false,
      error: response ? await errorReason(response) : "Could not delete the AI endpoint.",
    };
  }
  return { ok: true };
}
