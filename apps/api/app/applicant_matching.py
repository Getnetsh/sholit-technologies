"""Applicant matching and ranking engine with local fallback and external AI plug-in."""

import json
import math
import re
from collections import Counter
from datetime import UTC, datetime
from typing import Annotated, Literal

import httpx
from pydantic import AfterValidator, BaseModel, Field

from app.ai_endpoints import AIEndpoint
from app.html_sanitizer import html_to_structured_text


def _ensure_utc(value: datetime) -> datetime:
    if value.tzinfo is None or value.utcoffset() is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


UtcDateTime = Annotated[datetime, AfterValidator(_ensure_utc)]
MatchTier = Literal["strong", "good", "moderate", "low"]
ScoringSource = Literal["local_fallback", "external_ai"]


class MatchBreakdown(BaseModel):
    requirements_score: int = Field(ge=0, le=100)
    similarity_score: int = Field(ge=0, le=100)
    experience_score: int = Field(ge=0, le=100)
    completeness_score: int = Field(ge=0, le=100)


class MatchResult(BaseModel):
    score: int = Field(ge=0, le=100)
    tier: MatchTier
    source: ScoringSource = "local_fallback"
    endpoint_name: str | None = None
    matched_keywords: list[str] = Field(default_factory=list)
    missing_keywords: list[str] = Field(default_factory=list)
    summary: str
    breakdown: MatchBreakdown
    resume_parsed: bool = True
    scored_at: UtcDateTime | None = None


STOP_WORDS = frozenset({
    "a", "about", "above", "across", "after", "all", "also", "am", "an", "and", "any", "are", "as", "at",
    "be", "because", "been", "before", "being", "between", "both", "bring", "but", "by",
    "can", "candidate", "candidates", "company", "core", "could",
    "day", "days", "deliver", "delivery", "description", "do", "does", "done", "during",
    "each", "either", "email", "ensure", "etc", "every", "excellent", "expected", "experience",
    "for", "from", "full", "good", "great", "growing",
    "has", "have", "having", "he", "her", "here", "high", "his", "how",
    "ideal", "if", "in", "include", "including", "into", "is", "it", "its",
    "job", "join", "just", "key", "knowledge",
    "looking", "make", "may", "me", "more", "most", "must", "my",
    "need", "needed", "new", "not", "of", "on", "one", "only", "open", "opportunity", "or", "other", "our", "out", "over",
    "part", "people", "per", "please", "plus", "position", "preferred", "proven", "provide",
    "qualifications", "qualified", "quality", "related", "relevant", "required", "requirement", "requirements",
    "responsibilities", "responsibility", "role", "roles",
    "same", "seeking", "self", "she", "sholit", "should", "skill", "skills", "so", "solid", "some", "strong", "such", "support",
    "team", "teams", "technologies", "than", "that", "the", "their", "them", "then", "there", "these", "they", "this", "those",
    "through", "time", "to", "together", "understand", "understanding", "up", "us", "use", "using",
    "very", "want", "we", "well", "what", "when", "where", "which", "who", "will", "with", "within", "without", "work", "working", "would",
    "year", "years", "you", "your", "you'll", "ability", "able", "apply", "applicant", "based", "build", "building",
})

SHORT_TECHNICAL_TOKENS = frozenset({
    "ai", "ml", "qa", "ui", "ux", "ci", "cd", "go", "c", "c#", "c++", "r", "js", "ts", "py", "db", "bi", "hr", "pm", "pr", "os", "ip",
})

CANONICAL_SYNONYMS = {
    "js": "javascript",
    "ts": "typescript",
    "py": "python",
    "postgres": "postgresql",
    "pg": "postgresql",
    "k8s": "kubernetes",
    "nextjs": "next.js",
    "nodejs": "node.js",
    "reactjs": "react",
    "vuejs": "vue.js",
    "dotnet": ".net",
    "csharp": "c#",
    "cpp": "c++",
    "cicd": "ci/cd",
    "uiux": "ui/ux",
    "restful": "rest",
    "apis": "api",
    "microservices": "microservice",
    "databases": "database",
    "frontend": "front-end",
    "backend": "back-end",
    "fullstack": "full-stack",
    "devops": "devops",
    "ml": "machine learning",
    "ai": "artificial intelligence",
}

REQUIREMENT_HEADING_RE = re.compile(
    r"(?:requirement|qualification|what you.?ll bring|skills|must[- ]have|essential|who you are|tech stack|preferred|experience)",
    re.IGNORECASE,
)

TOKEN_RE = re.compile(r"(?:\.net|c\+\+|c#|ci/cd|ui/ux|[a-z0-9]+(?:[.#+/-][a-z0-9]+)*)", re.IGNORECASE)


def tier_for_score(score: int) -> MatchTier:
    if score >= 75:
        return "strong"
    if score >= 55:
        return "good"
    if score >= 35:
        return "moderate"
    return "low"


def _stem_token(token: str) -> str:
    token = token.lower().strip(".,;:!?()[]{}\"'")
    if not token:
        return ""
    if token in CANONICAL_SYNONYMS:
        token = CANONICAL_SYNONYMS[token]
    if len(token) > 5:
        for suffix in ("ings", "ing", "tion", "sion", "ment", "ness", "ers", "ors", "ies", "ed", "er", "or", "es", "s"):
            if token.endswith(suffix) and len(token) - len(suffix) >= 4:
                if suffix == "ies":
                    return token[:-3] + "y"
                return token[:-len(suffix)]
    elif len(token) > 4 and token.endswith("s") and not token.endswith(("ss", "us", "is", "js", "ts")):
        return token[:-1]
    return token


def _tokenize(text: str) -> list[tuple[str, str]]:
    """Return list of (display_token, normalized_stem) pairs excluding stop words."""
    results: list[tuple[str, str]] = []
    for raw in TOKEN_RE.findall(text or ""):
        lower = raw.lower().strip(".-+/")
        if not lower:
            continue
        if len(lower) < 3 and lower not in SHORT_TECHNICAL_TOKENS:
            continue
        if lower.isdigit():
            continue
        if lower in STOP_WORDS:
            continue
        stem = _stem_token(lower)
        if not stem or stem in STOP_WORDS:
            continue
        results.append((raw, stem))
    return results


def _extract_weighted_requirements(
    job_title: str,
    job_summary: str,
    job_body: str,
    job_technologies: list[str] | None = None,
) -> dict[str, tuple[float, str]]:
    """Extract weighted requirement terms (stem -> (weight, display_label))."""
    weighted: dict[str, float] = {}
    labels: dict[str, str] = {}

    def add_term(display: str, stem: str, weight: float) -> None:
        weighted[stem] = weighted.get(stem, 0.0) + weight
        # Prefer cleaner / shorter / cased display label.
        existing = labels.get(stem)
        if existing is None or (display[0].isupper() and not existing[0].isupper()):
            labels[stem] = display

    def ingest_block(text: str, base_weight: float) -> None:
        toks = _tokenize(text)
        seen_in_block: set[str] = set()
        for idx, (disp, stem) in enumerate(toks):
            # Dampen repetition within the same section.
            factor = 1.0 if stem not in seen_in_block else 0.25
            seen_in_block.add(stem)
            add_term(disp, stem, base_weight * factor)
            # Capture meaningful two-word phrases (e.g. "machine learning", "project management").
            if idx + 1 < len(toks):
                next_disp, next_stem = toks[idx + 1]
                if next_stem != stem and len(stem) >= 3 and len(next_stem) >= 3:
                    bigram_key = f"{stem} {next_stem}"
                    if bigram_key not in seen_in_block:
                        seen_in_block.add(bigram_key)
                        add_term(f"{disp} {next_disp}", bigram_key, base_weight * 0.8)

    if job_title:
        ingest_block(job_title, 3.0)
    if job_summary:
        ingest_block(job_summary, 1.8)
    for tech in job_technologies or []:
        if tech and tech.strip():
            for disp, stem in _tokenize(tech):
                add_term(tech.strip() if " " not in tech.strip() else disp, stem, 3.2)

    current_weight = 1.3
    for raw_line in (job_body or "").splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if line.startswith("#") or (len(line) < 60 and line.endswith(":")):
            heading = line.lstrip("#").strip(": ")
            current_weight = 2.6 if REQUIREMENT_HEADING_RE.search(heading) else 1.3
            continue
        is_bullet = line.startswith(("-", "*", "•"))
        ingest_block(line.lstrip("-*• "), current_weight * (1.2 if is_bullet else 1.0))

    return {stem: (weight, labels[stem]) for stem, weight in weighted.items()}


def _cosine_similarity(job_text: str, candidate_text: str) -> float:
    job_toks = [stem for _, stem in _tokenize(job_text)]
    cand_toks = [stem for _, stem in _tokenize(candidate_text)]
    if not job_toks or not cand_toks:
        return 0.0

    def with_bigrams(tokens: list[str]) -> Counter[str]:
        counts = Counter(tokens)
        for i in range(len(tokens) - 1):
            counts[f"{tokens[i]} {tokens[i + 1]}"] += 1
        return counts

    v1 = with_bigrams(job_toks)
    v2 = with_bigrams(cand_toks)
    dot = sum(count * v2.get(term, 0) for term, count in v1.items())
    if dot == 0:
        return 0.0
    mag1 = math.sqrt(sum(c * c for c in v1.values()))
    mag2 = math.sqrt(sum(c * c for c in v2.values()))
    if mag1 == 0 or mag2 == 0:
        return 0.0
    return dot / (mag1 * mag2)


def _extract_required_years(text: str) -> int | None:
    matches = re.findall(r"(\d{1,2})\s*\+?\s*(?:to\s*\d{1,2}\s*)?years?(?:\s+of)?\s+(?:experience|in|working|building)?", text, re.IGNORECASE)
    years = [int(m) for m in matches if 1 <= int(m) <= 20]
    return max(years) if years else None


def _estimate_candidate_years(text: str) -> int | None:
    explicit = _extract_required_years(text)
    current_year = datetime.now(UTC).year
    ranges = re.findall(
        r"\b(20\d{2}|19\d{2})\s*(?:-|–|—|to)\s*(20\d{2}|present|current|now)\b",
        text,
        re.IGNORECASE,
    )
    span_years: list[int] = []
    for start_str, end_str in ranges:
        start = int(start_str)
        end = current_year if end_str.lower() in {"present", "current", "now"} else int(end_str)
        if 1980 <= start <= current_year and start <= end <= current_year + 1:
            span_years.append(end - start)
    inferred = min(25, sum(span_years)) if span_years else None
    if explicit is not None and inferred is not None:
        return max(explicit, inferred)
    return explicit if explicit is not None else inferred


def _degree_score(job_text: str, candidate_text: str) -> float | None:
    wants_degree = bool(re.search(r"\b(?:bachelor|bsc|b\.sc|ba|master|msc|m\.sc|phd|degree|computer science|engineering)\b", job_text, re.IGNORECASE))
    if not wants_degree:
        return None
    has_degree = bool(re.search(r"\b(?:bachelor|bsc|b\.sc|ba|master|msc|m\.sc|phd|university|college|degree|computer science|software engineering|engineering)\b", candidate_text, re.IGNORECASE))
    return 1.0 if has_degree else 0.25


def score_applicant_locally(
    *,
    job_title: str,
    job_summary: str,
    job_body: str,
    cover_letter: str,
    resume_text: str,
    job_technologies: list[str] | None = None,
) -> MatchResult:
    """Deterministic local fallback scoring comparing applicant resume + cover letter to job requirements."""
    resume_clean = (resume_text or "").strip()
    cover_clean = (cover_letter or "").strip()
    job_body_plain = html_to_structured_text(job_body or "")
    resume_parsed = len(resume_clean) >= 20
    candidate_combined = f"{resume_clean}\n{cover_clean}".strip()
    job_combined = f"{job_title}\n{job_summary}\n{job_body_plain}".strip()

    weighted_reqs = _extract_weighted_requirements(job_title, job_summary, job_body_plain, job_technologies)

    resume_stems = {stem for _, stem in _tokenize(resume_clean)}
    cover_stems = {stem for _, stem in _tokenize(cover_clean)}
    # Also include bigrams from candidate text so bigram requirements match accurately.
    resume_seq = [stem for _, stem in _tokenize(resume_clean)]
    cover_seq = [stem for _, stem in _tokenize(cover_clean)]
    resume_bigrams = {f"{resume_seq[i]} {resume_seq[i + 1]}" for i in range(len(resume_seq) - 1)}
    cover_bigrams = {f"{cover_seq[i]} {cover_seq[i + 1]}" for i in range(len(cover_seq) - 1)}
    resume_all = resume_stems | resume_bigrams
    candidate_all = resume_all | cover_stems | cover_bigrams

    # Separate single-word core requirements from bigrams for clean scoring & display.
    unigram_reqs = {k: v for k, v in weighted_reqs.items() if " " not in k}
    bigram_reqs = {k: v for k, v in weighted_reqs.items() if " " in k}

    # Select top 24 highest-weighted unigrams + top 6 bigrams as the target requirement profile.
    top_unigrams = sorted(unigram_reqs.items(), key=lambda kv: (-kv[1][0], kv[0]))[:24]
    top_bigrams = sorted(bigram_reqs.items(), key=lambda kv: (-kv[1][0], kv[0]))[:6]
    ranked_reqs = top_unigrams + top_bigrams

    total_weight = sum(weight for _, (weight, _) in ranked_reqs) or 1.0
    matched_weight = 0.0
    matched_display: list[tuple[float, str]] = []
    missing_display: list[tuple[float, str]] = []

    for key, (weight, label) in ranked_reqs:
        if key in resume_all:
            matched_weight += weight
            matched_display.append((weight, label))
        elif key in candidate_all:
            # Mentioned in cover letter only: 0.85 credit.
            matched_weight += weight * 0.85
            matched_display.append((weight * 0.85, label))
        else:
            missing_display.append((weight, label))

    requirements_ratio = min(1.0, matched_weight / total_weight) if ranked_reqs else 0.0
    requirements_score = round(requirements_ratio * 100)

    raw_cosine = _cosine_similarity(job_combined, candidate_combined)
    # Typical strong document cosine is 0.35-0.65; map smoothly onto 0-100.
    similarity_score = min(100, round(math.sqrt(min(1.0, raw_cosine / 0.55)) * 100)) if raw_cosine > 0 else 0

    req_years = _extract_required_years(job_combined)
    cand_years = _estimate_candidate_years(candidate_combined)
    degree_match = _degree_score(job_combined, candidate_combined)

    exp_components: list[float] = []
    if req_years is not None:
        if cand_years is not None:
            exp_components.append(min(1.0, cand_years / max(1, req_years)))
        else:
            exp_components.append(0.35 if resume_parsed else 0.25)
    if degree_match is not None:
        exp_components.append(degree_match)

    if exp_components:
        experience_score = round((sum(exp_components) / len(exp_components)) * 100)
    else:
        # No explicit years/degree specified: derive proportionally from requirements + similarity.
        experience_score = round(requirements_score * 0.65 + similarity_score * 0.35)

    completeness_points = 0
    if resume_parsed:
        completeness_points += 55 if len(resume_clean) >= 200 else 35
    if len(cover_clean) >= 80:
        completeness_points += 30
    elif len(cover_clean) >= 20:
        completeness_points += 20
    elif len(cover_clean) >= 10:
        completeness_points += 10
    if cover_stems & set(unigram_reqs):
        completeness_points += 15
    completeness_score = min(100, completeness_points)

    overall = round(
        requirements_score * 0.55
        + similarity_score * 0.20
        + experience_score * 0.15
        + completeness_score * 0.10
    )
    overall = max(0, min(100, overall))

    # Deduplicate matched/missing display lists (preferring unigrams unless bigram is unique).
    def dedupe_labels(entries: list[tuple[float, str]], limit: int) -> list[str]:
        entries.sort(key=lambda pair: (-pair[0], pair[1].lower()))
        out: list[str] = []
        seen_lower: set[str] = set()
        for _, label in entries:
            low = label.lower()
            if low in seen_lower:
                continue
            seen_lower.add(low)
            out.append(label)
            if len(out) >= limit:
                break
        return out

    matched_keywords = dedupe_labels(matched_display, 10)
    missing_keywords = dedupe_labels(missing_display, 8)

    if not ranked_reqs:
        summary = "Scored using application completeness because the vacancy description has limited structured requirements."
    elif not resume_parsed:
        summary = (
            f"Matched {len(matched_keywords)} role keywords from the cover letter. "
            "No selectable text was extracted from the attached resume (it may be scanned); review the file directly."
        )
    else:
        matched_preview = ", ".join(matched_keywords[:4])
        missing_preview = ", ".join(missing_keywords[:3])
        if matched_keywords and missing_keywords:
            summary = (
                f"Matched {len(matched_keywords)} key requirements ({matched_preview}); "
                f"not explicitly found: {missing_preview}."
            )
        elif matched_keywords:
            summary = f"Strong overlap across resume and cover letter ({matched_preview})."
        else:
            summary = (
                f"Low keyword overlap with the vacancy requirements"
                f"{f' (missing {missing_preview})' if missing_preview else ''}."
            )

    return MatchResult(
        score=overall,
        tier=tier_for_score(overall),
        source="local_fallback",
        endpoint_name=None,
        matched_keywords=matched_keywords,
        missing_keywords=missing_keywords,
        summary=summary,
        breakdown=MatchBreakdown(
            requirements_score=requirements_score,
            similarity_score=similarity_score,
            experience_score=experience_score,
            completeness_score=completeness_score,
        ),
        resume_parsed=resume_parsed,
        scored_at=datetime.now(UTC),
    )


def _extract_json_object(raw_text: str) -> dict | None:
    text = (raw_text or "").strip()
    if not text:
        return None
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except ValueError:
        pass
    match = re.search(r"\{.*\}", text, flags=re.DOTALL)
    if not match:
        return None
    try:
        parsed = json.loads(match.group(0))
        return parsed if isinstance(parsed, dict) else None
    except ValueError:
        return None


def _parse_external_ai_payload(payload: object, provider_type: str) -> dict | None:
    if not isinstance(payload, dict):
        return None

    # Direct JSON response from a custom scoring webhook (e.g. {"score": 82, ...} or {"result": {...}}).
    if "score" in payload:
        return payload
    if isinstance(payload.get("result"), dict) and "score" in payload["result"]:
        return payload["result"]

    # Chat Completions format.
    choices = payload.get("choices")
    if isinstance(choices, list) and choices:
        first = choices[0]
        if isinstance(first, dict):
            message = first.get("message")
            if isinstance(message, dict) and isinstance(message.get("content"), str):
                return _extract_json_object(message["content"])

    # Responses API format.
    output = payload.get("output")
    if isinstance(output, list):
        texts: list[str] = []
        for item in output:
            if not isinstance(item, dict):
                continue
            for part in item.get("content", []) or []:
                if isinstance(part, dict) and part.get("type") == "output_text" and isinstance(part.get("text"), str):
                    texts.append(part["text"])
        if texts:
            return _extract_json_object("\n".join(texts))

    # Generic text field.
    for key in ("text", "content", "output_text"):
        if isinstance(payload.get(key), str):
            parsed = _extract_json_object(payload[key])
            if parsed is not None:
                return parsed
    return None


def score_applicant_with_external_ai(
    *,
    endpoint: AIEndpoint,
    job_title: str,
    job_summary: str,
    job_body: str,
    cover_letter: str,
    resume_text: str,
    fallback: MatchResult,
) -> tuple[MatchResult, bool]:
    """Attempt external AI scoring using a configured endpoint, falling back cleanly on failure.

    Returns (MatchResult, used_external_ai).
    """
    instructions = (
        "You are an objective hiring assistant. Compare the applicant's cover letter and resume text "
        "against the job title, summary, and requirements. Return ONLY a single JSON object with keys: "
        '"score" (integer 0-100), "matched_keywords" (array of up to 10 short skill/requirement strings), '
        '"missing_keywords" (array of up to 8 short skill/requirement strings), and '
        '"summary" (concise 1-2 sentence rationale under 320 characters).'
    )

    candidate_payload = {
        "job": {
            "title": job_title[:160],
            "summary": job_summary[:500],
            "requirements": html_to_structured_text(job_body or "")[:6000],
        },
        "applicant": {
            "cover_letter": (cover_letter or "")[:4000],
            "resume_text": (resume_text or "")[:12000],
        },
    }

    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if endpoint.api_key:
        headers["Authorization"] = f"Bearer {endpoint.api_key}"

    if endpoint.provider_type == "responses_api":
        request_body = {
            **({"model": endpoint.model_name} if endpoint.model_name else {}),
            "store": False,
            "max_output_tokens": 500,
            "instructions": instructions,
            "input": [{"role": "user", "content": json.dumps(candidate_payload, separators=(",", ":"))}],
        }
    elif endpoint.provider_type == "chat_completions":
        request_body = {
            **({"model": endpoint.model_name} if endpoint.model_name else {}),
            "temperature": 0.1,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": instructions},
                {"role": "user", "content": json.dumps(candidate_payload, separators=(",", ":"))},
            ],
        }
    else:
        request_body = {
            "instructions": instructions,
            "model": endpoint.model_name,
            **candidate_payload,
        }

    try:
        response = httpx.post(
            endpoint.endpoint_url,
            headers=headers,
            json=request_body,
            timeout=float(endpoint.timeout_seconds),
            follow_redirects=False,
        )
        response.raise_for_status()
        parsed = _parse_external_ai_payload(response.json(), endpoint.provider_type)
    except (httpx.HTTPError, ValueError, TypeError):
        return fallback, False

    if not isinstance(parsed, dict):
        return fallback, False

    raw_score = parsed.get("score")
    if not isinstance(raw_score, (int, float)) or isinstance(raw_score, bool):
        return fallback, False
    score = max(0, min(100, round(float(raw_score))))

    def clean_keywords(value: object, limit: int) -> list[str]:
        if not isinstance(value, list):
            return []
        cleaned: list[str] = []
        for item in value:
            if isinstance(item, str) and item.strip():
                cleaned.append(item.strip()[:60])
                if len(cleaned) >= limit:
                    break
        return cleaned

    summary = parsed.get("summary")
    if not isinstance(summary, str) or not summary.strip():
        summary = fallback.summary
    else:
        summary = summary.strip()[:400]

    matched = clean_keywords(parsed.get("matched_keywords"), 10) or fallback.matched_keywords
    missing = clean_keywords(parsed.get("missing_keywords"), 8) or fallback.missing_keywords

    return (
        MatchResult(
            score=score,
            tier=tier_for_score(score),
            source="external_ai",
            endpoint_name=endpoint.name,
            matched_keywords=matched,
            missing_keywords=missing,
            summary=summary,
            breakdown=fallback.breakdown,
            resume_parsed=fallback.resume_parsed,
            scored_at=datetime.now(UTC),
        ),
        True,
    )
