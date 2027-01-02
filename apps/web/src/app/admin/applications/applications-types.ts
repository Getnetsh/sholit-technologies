export type MatchTier = "strong" | "good" | "moderate" | "low";
export type ScoringSource = "local_fallback" | "external_ai";

export interface MatchBreakdown {
  requirements_score: number;
  similarity_score: number;
  experience_score: number;
  completeness_score: number;
}

export interface MatchResult {
  score: number;
  tier: MatchTier;
  source: ScoringSource;
  endpoint_name: string | null;
  matched_keywords: string[];
  missing_keywords: string[];
  summary: string;
  breakdown: MatchBreakdown;
  resume_parsed: boolean;
  scored_at: string | null;
}

export interface ResumeSummary {
  filename: string;
  content_type: string;
  file_size: number;
  extension: string;
  previewable: boolean;
  extracted_text_preview: string;
}

export interface ApplicationDetailsPayload {
  name: string;
  job_title: string;
  job_slug?: string;
  email: string;
  cover_letter: string;
  decision?: "accepted" | "declined";
  resume_filename?: string;
  resume_content_type?: string;
  resume_size?: number;
}

export interface ApplicationRecord {
  id: string;
  kind: string;
  reference_code: string;
  details: ApplicationDetailsPayload;
  created_at: string;
  resume: ResumeSummary;
  match: MatchResult;
  job_exists: boolean;
}

export interface JobApplicationBucket {
  slug: string;
  title: string;
  count: number;
}

export interface AIScoringStatus {
  configured: boolean;
  endpoint_name: string | null;
  provider_type: string | null;
}

export interface ApplicationListPage {
  items: ApplicationRecord[];
  has_next_page: boolean;
  total: number;
  pending_count: number;
  strong_match_count: number;
  jobs: JobApplicationBucket[];
  ai_scoring: AIScoringStatus;
}

export interface JobSnapshot {
  slug: string;
  title: string;
  summary: string;
  body: string;
  job_location: string | null;
  employment_type: string | null;
  workplace_type: string | null;
  exists: boolean;
}

export interface ApplicationDetail extends ApplicationRecord {
  resume_text: string;
  job: JobSnapshot;
  ai_scoring: AIScoringStatus;
}

export interface RescoreResponse {
  match: MatchResult;
  used_external_ai: boolean;
  message: string;
}
