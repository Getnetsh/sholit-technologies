"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import {
  createAIEndpointAction,
  deleteAIEndpointAction,
  listAIEndpoints,
  updateAIEndpointAction,
  type AIEndpointPurpose,
  type AIEndpointRecord,
  type AIProviderType,
} from "./ai-endpoints-actions";

const PROVIDER_LABELS: Record<AIProviderType, string> = {
  chat_completions: "Chat completions API",
  responses_api: "Responses API",
  custom_webhook: "Custom JSON Scoring Endpoint",
};

const PURPOSE_LABELS: Record<AIEndpointPurpose, string> = {
  applicant_matching: "Applicant matching & ranking",
  general: "General AI integration",
};

function sortEndpoints(items: AIEndpointRecord[]): AIEndpointRecord[] {
  return [...items].sort((a, b) => {
    if (a.is_default !== b.is_default) return a.is_default ? -1 : 1;
    if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
    return Date.parse(b.created_at) - Date.parse(a.created_at);
  });
}

export default function AIEndpointsManager({
  initialItems,
  initialError,
}: {
  initialItems: AIEndpointRecord[];
  initialError?: string;
}) {
  const [endpoints, setEndpoints] = useState<AIEndpointRecord[]>(() => sortEndpoints(initialItems));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError ?? "");
  const [notice, setNotice] = useState("");

  // Create form fields
  const [name, setName] = useState("");
  const [endpointUrl, setEndpointUrl] = useState("");
  const [providerType, setProviderType] = useState<AIProviderType>("chat_completions");
  const [modelName, setModelName] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [purpose, setPurpose] = useState<AIEndpointPurpose>("applicant_matching");
  const [timeoutSeconds, setTimeoutSeconds] = useState(15);
  const [notes, setNotes] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [isDefault, setIsDefault] = useState(initialItems.length === 0);

  // Edit / delete state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    name: string;
    endpoint_url: string;
    provider_type: AIProviderType;
    model_name: string;
    api_key: string;
    clear_api_key: boolean;
    purpose: AIEndpointPurpose;
    timeout_seconds: number;
    notes: string;
    enabled: boolean;
    is_default: boolean;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeMatching =
    endpoints.find((item) => item.enabled && item.purpose === "applicant_matching" && item.is_default) ??
    endpoints.find((item) => item.enabled && item.purpose === "applicant_matching") ??
    endpoints.find((item) => item.enabled && item.purpose === "general" && item.is_default) ??
    endpoints.find((item) => item.enabled && item.purpose === "general") ??
    null;

  async function refreshList() {
    const refreshed = await listAIEndpoints();
    if (refreshed.ok) {
      setEndpoints(sortEndpoints(refreshed.items));
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setNotice("");

    const trimmedName = name.trim();
    const trimmedUrl = endpointUrl.trim();
    if (!trimmedName) {
      setError("Enter a display name for the AI endpoint.");
      return;
    }
    if (!trimmedUrl.startsWith("https://")) {
      setError("External AI endpoints must begin with https://.");
      return;
    }

    setBusy(true);
    try {
      const result = await createAIEndpointAction({
        name: trimmedName,
        endpoint_url: trimmedUrl,
        provider_type: providerType,
        model_name: modelName.trim() || null,
        api_key: apiKey.trim() || null,
        purpose,
        enabled,
        is_default: enabled && isDefault,
        timeout_seconds: timeoutSeconds,
        notes: notes.trim() || null,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      await refreshList();
      setName("");
      setEndpointUrl("");
      setModelName("");
      setApiKey("");
      setNotes("");
      setTimeoutSeconds(15);
      setEnabled(true);
      setIsDefault(false);
      setNotice(`Added external AI endpoint "${result.item.name}".`);
    } catch {
      setError("Could not save the external AI endpoint.");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(item: AIEndpointRecord) {
    setError("");
    setNotice("");
    setConfirmDeleteId(null);
    setEditingId(item.id);
    setEditDraft({
      name: item.name,
      endpoint_url: item.endpoint_url,
      provider_type: item.provider_type,
      model_name: item.model_name ?? "",
      api_key: "",
      clear_api_key: false,
      purpose: item.purpose,
      timeout_seconds: item.timeout_seconds,
      notes: item.notes ?? "",
      enabled: item.enabled,
      is_default: item.is_default,
    });
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingId || !editDraft || busy) return;
    setError("");
    setNotice("");
    if (!editDraft.endpoint_url.trim().startsWith("https://")) {
      setError("External AI endpoints must begin with https://.");
      return;
    }
    setBusy(true);
    try {
      const result = await updateAIEndpointAction(editingId, {
        name: editDraft.name.trim(),
        endpoint_url: editDraft.endpoint_url.trim(),
        provider_type: editDraft.provider_type,
        model_name: editDraft.model_name.trim() || null,
        ...(editDraft.clear_api_key
          ? { clear_api_key: true }
          : editDraft.api_key.trim()
            ? { api_key: editDraft.api_key.trim() }
            : {}),
        purpose: editDraft.purpose,
        timeout_seconds: editDraft.timeout_seconds,
        notes: editDraft.notes.trim() || null,
        enabled: editDraft.enabled,
        is_default: editDraft.enabled && editDraft.is_default,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      await refreshList();
      setEditingId(null);
      setEditDraft(null);
      setNotice(`Updated "${result.item.name}".`);
    } catch {
      setError("Could not update the external AI endpoint.");
    } finally {
      setBusy(false);
    }
  }

  async function quickUpdate(item: AIEndpointRecord, patch: { enabled?: boolean; is_default?: boolean }) {
    if (busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const result = await updateAIEndpointAction(item.id, patch);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      await refreshList();
      setNotice(
        patch.is_default
          ? `"${result.item.name}" is now the active default scoring endpoint.`
          : result.item.enabled
            ? `Enabled "${result.item.name}".`
            : `Disabled "${result.item.name}".`,
      );
    } catch {
      setError("Could not update endpoint status.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(item: AIEndpointRecord) {
    if (busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const result = await deleteAIEndpointAction(item.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setConfirmDeleteId(null);
      if (editingId === item.id) {
        setEditingId(null);
        setEditDraft(null);
      }
      await refreshList();
      setNotice(`Removed "${item.name}".`);
    } catch {
      setError("Could not delete endpoint.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="ai-endpoints" className="staff-panel ai-settings-panel" aria-labelledby="ai-endpoints-title">
      <div className="ai-settings-header">
        <div>
          <p className="staff-eyebrow">Recruitment &amp; AI integrations</p>
          <h2 id="ai-endpoints-title">External AI API endpoints</h2>
          <p className="staff-muted">
            Add and manage external HTTPS AI model links for applicant resume scoring and ranking. When no external
            endpoint is enabled or reachable, the built-in local matching algorithm scores and ranks applicants automatically.
          </p>
        </div>
        <Link className="staff-button staff-button-quiet" href="/admin/applications">
          View ranked applications
        </Link>
      </div>

      {/* Active engine status banner */}
      <div className={`ai-engine-banner${activeMatching ? " is-external" : ""}`} role="status">
        <div>
          <strong>
            {activeMatching
              ? `External AI ready: ${activeMatching.name}`
              : "Using local fallback matching algorithm"}
          </strong>
          <p className="staff-muted">
            {activeMatching
              ? `${PROVIDER_LABELS[activeMatching.provider_type]} · ${activeMatching.endpoint_url}${activeMatching.model_name ? ` · Model: ${activeMatching.model_name}` : ""}`
              : "No enabled external AI endpoint is configured yet. Applicants are scored locally against job requirements."}
          </p>
        </div>
      </div>

      {notice && (
        <p className="staff-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="staff-notice staff-notice-error" role="alert">
          {error}
        </p>
      )}

      {/* Existing Endpoints List */}
      <div className="ai-endpoints-list">
        <h3>Configured endpoints ({endpoints.length})</h3>
        {endpoints.length === 0 ? (
          <div className="ai-endpoints-empty">
            <p className="staff-muted">
              No external AI endpoints stored yet. Add an HTTPS API endpoint below to connect an external AI model.
            </p>
          </div>
        ) : (
          endpoints.map((item) => {
            const isEditing = editingId === item.id && editDraft !== null;
            return (
              <article key={item.id} className={`ai-endpoint-card${item.is_default && item.enabled ? " is-default" : ""}`}>
                {isEditing ? (
                  <form className="ai-endpoint-form" onSubmit={handleSaveEdit}>
                    <div className="ai-form-grid">
                      <label>
                        Display name
                        <input
                          type="text"
                          required
                          maxLength={120}
                          value={editDraft.name}
                          onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                        />
                      </label>
                      <label>
                        API endpoint URL (HTTPS)
                        <input
                          type="url"
                          required
                          maxLength={500}
                          value={editDraft.endpoint_url}
                          onChange={(e) => setEditDraft({ ...editDraft, endpoint_url: e.target.value })}
                        />
                      </label>
                      <label>
                        Provider format
                        <select
                          value={editDraft.provider_type}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, provider_type: e.target.value as AIProviderType })
                          }
                        >
                          {Object.entries(PROVIDER_LABELS).map(([val, label]) => (
                            <option key={val} value={val}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Purpose
                        <select
                          value={editDraft.purpose}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, purpose: e.target.value as AIEndpointPurpose })
                          }
                        >
                          {Object.entries(PURPOSE_LABELS).map(([val, label]) => (
                            <option key={val} value={val}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Model name (optional)
                        <input
                          type="text"
                          maxLength={120}
                          value={editDraft.model_name}
                          onChange={(e) => setEditDraft({ ...editDraft, model_name: e.target.value })}
                          placeholder="Most chat APIs need one"
                        />
                      </label>
                      <label>
                        Timeout (seconds)
                        <input
                          type="number"
                          min={3}
                          max={60}
                          value={editDraft.timeout_seconds}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, timeout_seconds: Number(e.target.value) || 15 })
                          }
                        />
                      </label>
                    </div>
                    <label>
                      Replace API key / Bearer token (leave blank to keep existing)
                      <input
                        type="password"
                        autoComplete="new-password"
                        maxLength={2000}
                        disabled={editDraft.clear_api_key}
                        value={editDraft.api_key}
                        onChange={(e) => setEditDraft({ ...editDraft, api_key: e.target.value })}
                        placeholder={item.has_api_key ? `Stored key ${item.api_key_hint ?? "••••"}` : "Optional API key"}
                      />
                    </label>
                    {item.has_api_key && (
                      <label className="ai-checkbox-row">
                        <input
                          type="checkbox"
                          checked={editDraft.clear_api_key}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, clear_api_key: e.target.checked, api_key: "" })
                          }
                        />
                        Remove stored API key
                      </label>
                    )}
                    <label>
                      Notes (optional)
                      <input
                        type="text"
                        maxLength={500}
                        value={editDraft.notes}
                        onChange={(e) => setEditDraft({ ...editDraft, notes: e.target.value })}
                      />
                    </label>
                    <div className="ai-checkbox-group">
                      <label className="ai-checkbox-row">
                        <input
                          type="checkbox"
                          checked={editDraft.enabled}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              enabled: e.target.checked,
                              is_default: e.target.checked ? editDraft.is_default : false,
                            })
                          }
                        />
                        Enabled
                      </label>
                      <label className="ai-checkbox-row">
                        <input
                          type="checkbox"
                          disabled={!editDraft.enabled}
                          checked={editDraft.enabled && editDraft.is_default}
                          onChange={(e) => setEditDraft({ ...editDraft, is_default: e.target.checked })}
                        />
                        Active default endpoint
                      </label>
                    </div>
                    <div className="ai-endpoint-actions">
                      <button type="submit" className="staff-button" disabled={busy}>
                        {busy ? "Saving…" : "Save changes"}
                      </button>
                      <button
                        type="button"
                        className="staff-button staff-button-quiet"
                        disabled={busy}
                        onClick={() => {
                          setEditingId(null);
                          setEditDraft(null);
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="ai-endpoint-top">
                      <div className="ai-endpoint-identity">
                        <div className="ai-endpoint-title-row">
                          <strong>{item.name}</strong>
                          {item.is_default && item.enabled && (
                            <span className="staff-status staff-status-active">Active default</span>
                          )}
                          {!item.enabled && (
                            <span className="staff-status staff-status-inactive">Disabled</span>
                          )}
                          <span className="staff-role">{PURPOSE_LABELS[item.purpose]}</span>
                        </div>
                        <code className="ai-endpoint-url">{item.endpoint_url}</code>
                        <div className="ai-endpoint-meta">
                          <span>{PROVIDER_LABELS[item.provider_type]}</span>
                          {item.model_name && <span>Model: {item.model_name}</span>}
                          <span>
                            {item.has_api_key ? `API key saved (${item.api_key_hint ?? "••••"})` : "No API key"}
                          </span>
                          <span>Timeout: {item.timeout_seconds}s</span>
                        </div>
                        {item.notes && <p className="staff-muted ai-endpoint-notes">{item.notes}</p>}
                      </div>

                      <div className="ai-endpoint-actions">
                        {item.enabled && !item.is_default && (
                          <button
                            type="button"
                            className="staff-button"
                            disabled={busy}
                            onClick={() => void quickUpdate(item, { is_default: true })}
                          >
                            Set active
                          </button>
                        )}
                        <button
                          type="button"
                          className="staff-button staff-button-quiet"
                          disabled={busy}
                          onClick={() => void quickUpdate(item, { enabled: !item.enabled })}
                        >
                          {item.enabled ? "Disable" : "Enable"}
                        </button>
                        <button
                          type="button"
                          className="staff-button staff-button-quiet"
                          disabled={busy}
                          onClick={() => startEdit(item)}
                        >
                          Edit
                        </button>
                        {confirmDeleteId === item.id ? (
                          <>
                            <button
                              type="button"
                              className="staff-button ai-danger-btn"
                              disabled={busy}
                              onClick={() => void handleDelete(item)}
                            >
                              Confirm delete
                            </button>
                            <button
                              type="button"
                              className="staff-button staff-button-quiet"
                              disabled={busy}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="staff-button staff-button-quiet"
                            disabled={busy}
                            onClick={() => setConfirmDeleteId(item.id)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Add New Endpoint Form */}
      <form className="ai-endpoint-form ai-create-form" onSubmit={handleCreate}>
        <h3>Add external AI API endpoint</h3>
        <div className="ai-form-grid">
          <label>
            Display name
            <input
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Resume scorer"
            />
          </label>
          <label>
            API endpoint URL (HTTPS)
            <input
              type="url"
              required
              maxLength={500}
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
              placeholder="https://api.example.com/v1/chat/completions"
            />
          </label>
          <label>
            Provider format
            <select
              value={providerType}
              onChange={(e) => setProviderType(e.target.value as AIProviderType)}
            >
              {Object.entries(PROVIDER_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Purpose
            <select
              value={purpose}
              onChange={(e) => setPurpose(e.target.value as AIEndpointPurpose)}
            >
              {Object.entries(PURPOSE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Model identifier (optional)
            <input
              type="text"
              maxLength={120}
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              placeholder="Most chat APIs need one"
            />
          </label>
          <label>
            Timeout (seconds)
            <input
              type="number"
              min={3}
              max={60}
              value={timeoutSeconds}
              onChange={(e) => setTimeoutSeconds(Number(e.target.value) || 15)}
            />
          </label>
        </div>

        <label>
          API key / Bearer token (optional, stored server-side and never displayed again)
          <input
            type="password"
            autoComplete="new-password"
            maxLength={2000}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="sk-..."
          />
        </label>

        <label>
          Notes (optional)
          <input
            type="text"
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Deployment environment, quota notes, or team owner"
          />
        </label>

        <div className="ai-checkbox-group">
          <label className="ai-checkbox-row">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => {
                setEnabled(e.target.checked);
                if (!e.target.checked) setIsDefault(false);
              }}
            />
            Enable this endpoint immediately
          </label>
          <label className="ai-checkbox-row">
            <input
              type="checkbox"
              disabled={!enabled}
              checked={enabled && isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
            />
            Set as active default for applicant scoring
          </label>
        </div>

        <button type="submit" className="staff-button" disabled={busy}>
          {busy ? "Saving endpoint…" : "Save AI endpoint"}
        </button>
      </form>
    </section>
  );
}
