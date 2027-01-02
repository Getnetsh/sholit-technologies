"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  fetchApplicationDetail,
  rescoreApplicationAction,
  saveApplicationDecision,
} from "./actions";
import { JobDescription } from "../../job-description";
import type {
  ApplicationDetail,
  ApplicationListPage,
  ApplicationRecord,
  MatchTier,
} from "./applications-types";

interface Filters {
  page: number;
  job: string;
  status: string;
  sort: "relevance" | "newest";
  q: string;
}

const TIER_LABELS: Record<MatchTier, string> = {
  strong: "Strong match",
  good: "Good match",
  moderate: "Moderate match",
  low: "Low match",
};

function formatBytes(bytes: number): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(parsed);
}

function decisionLabel(decision?: "accepted" | "declined"): string {
  if (decision === "accepted") return "Accepted";
  if (decision === "declined") return "Declined";
  return "Pending review";
}

export default function ApplicationsWorkspace({
  data,
  filters,
  initialDetail,
  canConfigureAI,
}: {
  data: ApplicationListPage;
  filters: Filters;
  initialDetail?: ApplicationDetail | null;
  canConfigureAI: boolean;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const requestVersion = useRef(0);

  const [items, setItems] = useState<ApplicationRecord[]>(data.items);
  const [searchValue, setSearchValue] = useState(filters.q);
  const [jobFilter, setJobFilter] = useState(filters.job);
  const [statusFilter, setStatusFilter] = useState(filters.status);
  const [sortOrder, setSortOrder] = useState<"relevance" | "newest">(filters.sort);

  const [selectedId, setSelectedId] = useState<string | null>(initialDetail?.id ?? null);
  const [detail, setDetail] = useState<ApplicationDetail | null>(initialDetail ?? null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [previewTab, setPreviewTab] = useState<"visual" | "text">(
    initialDetail && !initialDetail.resume.previewable ? "text" : "visual",
  );
  const [rescoring, setRescoring] = useState(false);
  const [rescoreNotice, setRescoreNotice] = useState<{ state: "success" | "info" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (selectedId && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [selectedId]);

  const openApplicant = useCallback(async (record: ApplicationRecord) => {
    const version = ++requestVersion.current;
    setSelectedId(record.id);
    setDetail(null);
    setDetailError("");
    setRescoreNotice(null);
    setPreviewTab(record.resume.previewable ? "visual" : "text");
    setDetailLoading(true);

    try {
      const result = await fetchApplicationDetail(record.id);
      if (version !== requestVersion.current) return;
      if (result.ok) {
        setDetail(result.data);
        setPreviewTab(result.data.resume.previewable ? "visual" : "text");
      } else {
        setDetailError(result.error);
      }
    } catch {
      if (version === requestVersion.current) {
        setDetailError("Could not load applicant details. Try again.");
      }
    } finally {
      if (version === requestVersion.current) {
        setDetailLoading(false);
      }
    }
  }, []);

  function closeDrawer() {
    requestVersion.current += 1;
    dialogRef.current?.close();
    setSelectedId(null);
    setDetail(null);
    setDetailError("");
    setRescoreNotice(null);
    setDetailLoading(false);
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (jobFilter) params.set("job", jobFilter);
    if (statusFilter && statusFilter !== "all") params.set("status", statusFilter);
    if (sortOrder !== "relevance") params.set("sort", sortOrder);
    if (searchValue.trim()) params.set("q", searchValue.trim());
    const qs = params.toString();
    router.push(qs ? `/admin/applications?${qs}` : "/admin/applications");
  }

  function resetFilters() {
    setSearchValue("");
    setJobFilter("");
    setStatusFilter("all");
    setSortOrder("relevance");
    router.push("/admin/applications");
  }

  async function handleRescore(reference: string) {
    if (rescoring) return;
    setRescoring(true);
    setRescoreNotice(null);
    try {
      const result = await rescoreApplicationAction(reference);
      if (!result.ok) {
        setRescoreNotice({ state: "error", text: result.error });
        return;
      }
      const { match, used_external_ai, message } = result.data;
      setDetail((current) => (current?.id === reference ? { ...current, match } : current));
      setItems((current) => {
        const updated = current.map((item) => (item.id === reference ? { ...item, match } : item));
        if (sortOrder === "relevance") {
          return [...updated].sort((a, b) => b.match.score - a.match.score);
        }
        return updated;
      });
      setRescoreNotice({ state: used_external_ai ? "success" : "info", text: message });
      router.refresh();
    } catch {
      setRescoreNotice({ state: "error", text: "Scoring request failed. Try again." });
    } finally {
      setRescoring(false);
    }
  }

  const hasActiveFilters = Boolean(filters.job || filters.status !== "all" || filters.q || filters.sort !== "relevance");
  const rankOffset = (filters.page - 1) * 25;

  return (
    <div className="apps-workspace">
      {/* KPI summary row */}
      <section className="sholit-admin-stat-grid apps-kpi-grid" aria-label="Application overview">
        <article className="sholit-admin-stat apps-kpi-card">
          <span>Matching applicants</span>
          <strong>{data.total}</strong>
          <small>{filters.job ? "For selected vacancy" : "Across all vacancies"}</small>
        </article>
        <article className="sholit-admin-stat apps-kpi-card">
          <span>Pending review</span>
          <strong>{data.pending_count}</strong>
          <small>Awaiting hiring decision</small>
        </article>
        <article className="sholit-admin-stat apps-kpi-card">
          <span>Strong matches (75%+)</span>
          <strong>{data.strong_match_count}</strong>
          <small>Ranked at the top by relevance</small>
        </article>
        <article className="sholit-admin-stat apps-kpi-card">
          <span>Scoring engine</span>
          <strong className="apps-kpi-engine">
            {data.ai_scoring.configured ? data.ai_scoring.endpoint_name : "Local fallback"}
          </strong>
          <small>
            {data.ai_scoring.configured
              ? "External AI active with local fallback"
              : "Built-in resume & requirement matcher"}
            {canConfigureAI && (
              <>
                {" · "}
                <Link href="/admin/account#ai-endpoints" className="apps-inline-settings-link">
                  Configure AI
                </Link>
              </>
            )}
          </small>
        </article>
      </section>

      {/* Filter & Ranking Bar */}
      <section className="sholit-admin-panel apps-filter-panel" aria-label="Filter and rank applicants">
        <form className="apps-filter-form" onSubmit={applyFilters}>
          <label className="apps-filter-search">
            <span>Search applicants</span>
            <input
              type="search"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Ref (APP-…), name, email, or vacancy"
              maxLength={160}
            />
          </label>

          <label>
            <span>Vacancy</span>
            <select value={jobFilter} onChange={(event) => setJobFilter(event.target.value)}>
              <option value="">All vacancies</option>
              {data.jobs.map((job) => (
                <option key={job.slug} value={job.slug}>
                  {job.title} ({job.count})
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Review status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="pending">Pending review</option>
              <option value="accepted">Accepted</option>
              <option value="declined">Declined</option>
            </select>
          </label>

          <label>
            <span>Rank / Sort by</span>
            <select
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as "relevance" | "newest")}
            >
              <option value="relevance">Highest match score first</option>
              <option value="newest">Newest applications first</option>
            </select>
          </label>

          <div className="apps-filter-actions">
            <button type="submit" className="sholit-admin-button is-primary">
              Apply
            </button>
            {hasActiveFilters && (
              <button type="button" className="sholit-admin-button" onClick={resetFilters}>
                Reset
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Ranked Applicant Table */}
      <section className="sholit-admin-panel apps-list-panel" aria-labelledby="applications-list-title">
        <div className="sholit-admin-panel-heading">
          <div>
            <h2 id="applications-list-title">Ranked applicants</h2>
            <p>
              {sortOrder === "relevance"
                ? "Automatically ranked by resume & cover letter match against vacancy requirements. Select any row to inspect full details."
                : "Sorted by submission date. Select any row to inspect full details and match analysis."}
            </p>
          </div>
          <span className="apps-count-pill">
            Showing {items.length} of {data.total}
          </span>
        </div>

        {items.length === 0 ? (
          <div className="sholit-admin-empty">
            <h3>{hasActiveFilters ? "No matching applications" : "No applications yet"}</h3>
            <p>
              {hasActiveFilters
                ? "Try broadening your search, vacancy, or status filter."
                : "New candidate applications will appear here and be automatically ranked by match score."}
            </p>
          </div>
        ) : (
          <div className="apps-table-wrap">
            <table className="apps-table">
              <thead>
                <tr>
                  <th scope="col">Rank &amp; Match</th>
                  <th scope="col">Applicant</th>
                  <th scope="col">Vacancy</th>
                  <th scope="col">Matched skills &amp; signals</th>
                  <th scope="col">Resume</th>
                  <th scope="col">Status</th>
                  <th scope="col">Submitted</th>
                  <th scope="col">
                    <span className="sholit-sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => {
                  const rank = rankOffset + idx + 1;
                  const statusKey = item.details.decision ?? "pending";
                  return (
                    <tr
                      key={item.id}
                      className={`apps-row${selectedId === item.id ? " is-selected" : ""}`}
                      onClick={() => void openApplicant(item)}
                    >
                      <td>
                        <div className="apps-match-cell">
                          {sortOrder === "relevance" && <span className="apps-rank-badge">#{rank}</span>}
                          <div className="apps-score-stack">
                            <div className="apps-score-top">
                              <span className="apps-score-pill" data-tier={item.match.tier}>
                                {item.match.score}%
                              </span>
                              <span className="apps-source-tag" data-source={item.match.source}>
                                {item.match.source === "external_ai" ? "AI" : "Local"}
                              </span>
                            </div>
                            <div className="apps-score-bar" aria-hidden="true">
                              <span
                                data-tier={item.match.tier}
                                style={{ width: `${item.match.score}%` }}
                              />
                            </div>
                            <small className="apps-tier-label">{TIER_LABELS[item.match.tier]}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="apps-candidate-cell">
                          <div className="apps-candidate-name-row">
                            <strong>{item.details.name}</strong>
                            <code className="apps-ref-badge">{item.reference_code}</code>
                          </div>
                          <small>{item.details.email}</small>
                        </div>
                      </td>
                      <td>
                        <div className="apps-vacancy-cell">
                          <span>{item.details.job_title}</span>
                          {!item.job_exists && <small className="apps-muted-tag">Archived vacancy</small>}
                        </div>
                      </td>
                      <td>
                        <div className="apps-skills-cell">
                          <div className="apps-chip-row">
                            {item.match.matched_keywords.slice(0, 3).map((kw) => (
                              <span key={kw} className="apps-chip is-matched">
                                {kw}
                              </span>
                            ))}
                            {item.match.matched_keywords.length > 3 && (
                              <span className="apps-chip is-more">
                                +{item.match.matched_keywords.length - 3}
                              </span>
                            )}
                            {item.match.matched_keywords.length === 0 && (
                              <span className="apps-muted-text">No direct keyword hits</span>
                            )}
                          </div>
                          <small className="apps-match-excerpt" title={item.match.summary}>
                            {item.match.summary}
                          </small>
                        </div>
                      </td>
                      <td>
                        <div className="apps-resume-cell">
                          <span className="apps-ext-badge">{item.resume.extension}</span>
                          <small>{formatBytes(item.resume.file_size)}</small>
                        </div>
                      </td>
                      <td>
                        <span className="apps-status-pill" data-status={statusKey}>
                          {decisionLabel(item.details.decision)}
                        </span>
                      </td>
                      <td className="apps-date-cell">{formatDate(item.created_at)}</td>
                      <td>
                        <button
                          type="button"
                          className="apps-review-btn"
                          onClick={(event) => {
                            event.stopPropagation();
                            void openApplicant(item);
                          }}
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Applicant Detail Drawer Dialog */}
      <dialog
        ref={dialogRef}
        className="apps-drawer-dialog"
        aria-labelledby="apps-drawer-title"
        onClick={(event) => {
          if (event.target === dialogRef.current) closeDrawer();
        }}
        onCancel={(event) => {
          event.preventDefault();
          closeDrawer();
        }}
      >
        <div className="apps-drawer-shell">
          <header className="apps-drawer-header">
            <div className="apps-drawer-title-group">
              <p className="sholit-admin-eyebrow">Applicant review</p>
              <h2 id="apps-drawer-title">
                {detail ? detail.details.name : "Loading applicant…"}
              </h2>
              {detail && (
                <p className="apps-drawer-subtitle">
                  Applied for <strong>{detail.details.job_title}</strong> ·{" "}
                  <a href={`mailto:${detail.details.email}`}>{detail.details.email}</a>
                </p>
              )}
            </div>
            <button type="button" className="sholit-admin-button" onClick={closeDrawer}>
              Close
            </button>
          </header>

          <div className="apps-drawer-body">
            {detailLoading && (
              <div className="apps-drawer-loading" role="status">
                Loading full application, match breakdown, and resume preview…
              </div>
            )}

            {detailError && (
              <p className="sholit-admin-notice" data-state="error" role="alert">
                {detailError}
              </p>
            )}

            {detail && (
              <>
                {/* Metadata strip */}
                <div className="apps-detail-meta-strip">
                  <div>
                    <span>Status</span>
                    <strong className="apps-status-pill" data-status={detail.details.decision ?? "pending"}>
                      {decisionLabel(detail.details.decision)}
                    </strong>
                  </div>
                  <div>
                    <span>Submitted (UTC)</span>
                    <strong>{formatDate(detail.created_at)}</strong>
                  </div>
                  <div>
                    <span>Reference number</span>
                    <code className="apps-ref-code-lg" title={detail.id}>{detail.reference_code}</code>
                  </div>
                </div>

                {/* Match Analysis Panel */}
                <section className="apps-drawer-card apps-match-card" aria-label="Vacancy match analysis">
                  <div className="apps-match-card-top">
                    <div className="apps-match-score-hero" data-tier={detail.match.tier}>
                      <strong>{detail.match.score}%</strong>
                      <span>{TIER_LABELS[detail.match.tier]}</span>
                    </div>
                    <div className="apps-match-summary-block">
                      <div className="apps-match-source-row">
                        <span className="apps-source-tag" data-source={detail.match.source}>
                          {detail.match.source === "external_ai"
                            ? `External AI · ${detail.match.endpoint_name ?? "Configured model"}`
                            : "Local fallback matcher"}
                        </span>
                        {!detail.match.resume_parsed && (
                          <span className="apps-warning-tag">No selectable resume text</span>
                        )}
                      </div>
                      <p>{detail.match.summary}</p>
                    </div>
                  </div>

                  {/* 4 sub-score bars */}
                  <div className="apps-breakdown-grid">
                    {[
                      ["Requirements match", detail.match.breakdown.requirements_score],
                      ["Content similarity", detail.match.breakdown.similarity_score],
                      ["Experience alignment", detail.match.breakdown.experience_score],
                      ["Application depth", detail.match.breakdown.completeness_score],
                    ].map(([label, score]) => (
                      <div key={String(label)} className="apps-breakdown-item">
                        <div className="apps-breakdown-label">
                          <span>{label}</span>
                          <strong>{score}%</strong>
                        </div>
                        <div className="apps-score-bar" aria-hidden="true">
                          <span
                            data-tier={
                              Number(score) >= 75
                                ? "strong"
                                : Number(score) >= 55
                                  ? "good"
                                  : Number(score) >= 35
                                    ? "moderate"
                                    : "low"
                            }
                            style={{ width: `${score}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Matched & Missing keywords */}
                  <div className="apps-keywords-columns">
                    <div>
                      <h4>Matched requirements ({detail.match.matched_keywords.length})</h4>
                      <div className="apps-chip-row">
                        {detail.match.matched_keywords.length > 0 ? (
                          detail.match.matched_keywords.map((kw) => (
                            <span key={kw} className="apps-chip is-matched">
                              {kw}
                            </span>
                          ))
                        ) : (
                          <span className="apps-muted-text">None detected</span>
                        )}
                      </div>
                    </div>
                    <div>
                      <h4>Unmentioned requirements ({detail.match.missing_keywords.length})</h4>
                      <div className="apps-chip-row">
                        {detail.match.missing_keywords.length > 0 ? (
                          detail.match.missing_keywords.map((kw) => (
                            <span key={kw} className="apps-chip is-missing">
                              {kw}
                            </span>
                          ))
                        ) : (
                          <span className="apps-muted-text">All top keywords covered</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Rescore controls */}
                  <div className="apps-rescore-bar">
                    <button
                      type="button"
                      className="sholit-admin-button"
                      disabled={rescoring}
                      onClick={() => void handleRescore(detail.id)}
                    >
                      {rescoring
                        ? "Scoring applicant…"
                        : detail.ai_scoring.configured
                          ? `Score with AI (${detail.ai_scoring.endpoint_name})`
                          : "Re-run local matching"}
                    </button>
                    {canConfigureAI && (
                      <Link href="/admin/account#ai-endpoints" className="sholit-admin-inline-link">
                        Manage external AI endpoints
                      </Link>
                    )}
                  </div>

                  {rescoreNotice && (
                    <p
                      className="sholit-admin-notice"
                      data-state={rescoreNotice.state === "error" ? "error" : "success"}
                      role="status"
                    >
                      {rescoreNotice.text}
                    </p>
                  )}
                </section>

                {/* Cover Letter / Application Summary */}
                <section className="apps-drawer-card" aria-label="Cover letter and application summary">
                  <h3>Cover letter / Application summary</h3>
                  <p className="apps-preserved-text">{detail.details.cover_letter}</p>
                </section>

                {/* Resume Preview & Download */}
                <section className="apps-drawer-card" aria-label="Attached resume">
                  <div className="apps-resume-header">
                    <div>
                      <h3>Attached resume</h3>
                      <p className="apps-resume-meta-line">
                        <span className="apps-ext-badge">{detail.resume.extension}</span>{" "}
                        <strong>{detail.resume.filename}</strong> · {formatBytes(detail.resume.file_size)}
                      </p>
                    </div>
                    <div className="apps-resume-actions">
                      <a
                        className="sholit-admin-button is-primary"
                        href={`/admin/applications/${detail.id}/cv`}
                      >
                        Download resume
                      </a>
                      {detail.resume.previewable && (
                        <a
                          className="sholit-admin-button"
                          href={`/admin/applications/${detail.id}/cv?inline=1`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open in new tab
                        </a>
                      )}
                    </div>
                  </div>

                  {detail.resume.previewable && (
                    <div className="apps-preview-tabs" role="tablist" aria-label="Resume view mode">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={previewTab === "visual"}
                        onClick={() => setPreviewTab("visual")}
                      >
                        PDF preview
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={previewTab === "text"}
                        onClick={() => setPreviewTab("text")}
                      >
                        Extracted text
                      </button>
                    </div>
                  )}

                  {detail.resume.previewable && previewTab === "visual" ? (
                    <div className="apps-pdf-frame-wrap">
                      <iframe
                        src={`/admin/applications/${detail.id}/cv?inline=1`}
                        title={`Resume preview for ${detail.details.name}`}
                        className="apps-pdf-frame"
                      />
                    </div>
                  ) : (
                    <div className="apps-extracted-text-wrap">
                      {detail.resume_text ? (
                        <pre className="apps-extracted-text">{detail.resume_text}</pre>
                      ) : (
                        <p className="apps-muted-text">
                          No selectable text could be extracted from this file. Use{" "}
                          <strong>Download resume</strong> above to inspect the original document.
                        </p>
                      )}
                    </div>
                  )}
                </section>

                {/* Vacancy Requirements Reference */}
                {detail.job.exists && (
                  <details className="apps-drawer-card apps-job-reference">
                    <summary>View vacancy requirements ({detail.job.title})</summary>
                    <div className="apps-job-reference-body">
                      {detail.job.summary && <p><strong>{detail.job.summary}</strong></p>}
                      <JobDescription body={detail.job.body} lang="en" />
                    </div>
                  </details>
                )}

                {/* Hiring Decision Panel */}
                <section className="apps-drawer-card" aria-label="Hiring decision">
                  <h3>Hiring decision</h3>
                  {detail.details.decision ? (
                    <p className="apps-decision-recorded">
                      Final decision recorded:{" "}
                      <span className="apps-status-pill" data-status={detail.details.decision}>
                        {decisionLabel(detail.details.decision)}
                      </span>
                    </p>
                  ) : (
                    <form action={saveApplicationDecision} className="sholit-admin-form apps-decision-form">
                      <input type="hidden" name="reference" value={detail.id} />
                      <input type="hidden" name="page" value={filters.page} />
                      <input type="hidden" name="job" value={filters.job} />
                      <input type="hidden" name="status" value={filters.status} />
                      <input type="hidden" name="sort" value={filters.sort} />
                      <input type="hidden" name="q" value={filters.q} />
                      <label>
                        Review outcome
                        <select name="outcome" defaultValue="" required>
                          <option value="" disabled>Choose an outcome</option>
                          <option value="accepted">Accept application</option>
                          <option value="declined">Decline application</option>
                        </select>
                      </label>
                      <label className="sholit-admin-checkbox">
                        <input type="checkbox" name="confirm" required />
                        Confirm final decision and notify {detail.details.email}
                      </label>
                      <button className="sholit-admin-button is-primary" type="submit">
                        Save and email applicant
                      </button>
                    </form>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}
