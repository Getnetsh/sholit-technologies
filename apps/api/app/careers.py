import base64
import binascii
import logging
import os
import re
import socket
import struct
from datetime import UTC, datetime
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import AfterValidator, BaseModel, ConfigDict, StringConstraints
from sqlalchemy import ForeignKey, Integer, LargeBinary, String, Text, select, update
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import email_service, inquiries, notifications
from app.admin import InquiryRecord, bearer, verified_role
from app.ai_endpoints import get_active_matching_endpoint
from app.applicant_matching import (
    MatchResult,
    score_applicant_locally,
    score_applicant_with_external_ai,
)
from app.content import Entry, Page, Slug, is_expired
from app.resume_parser import (
    CONTENT_TYPES,
    MAX_RESUME_BYTES,
    ResumeValidationError,
    extract_resume_text,
    sanitize_filename,
    validate_and_parse_resume,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1", tags=["careers"])
MAX_PDF = MAX_RESUME_BYTES


def _ensure_utc(value: datetime) -> datetime:
    if value.tzinfo is None or value.utcoffset() is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


UtcDateTime = Annotated[datetime, AfterValidator(_ensure_utc)]


def scan_resume(data: bytes) -> None:
    host = os.getenv("CLAMAV_HOST", "").strip()
    required = os.getenv("RESUME_SCAN_REQUIRED", "").strip().lower() in {"1", "true", "yes"}
    if not host:
        if required:
            logger.warning(
                "RESUME_SCAN_REQUIRED is enabled but CLAMAV_HOST is not configured; "
                "relying on built-in structural validation for resume uploads."
            )
        return
    try:
        port = int(os.getenv("CLAMAV_PORT", "3310"))
        if not 1 <= port <= 65535:
            raise ValueError("invalid ClamAV port")
        with socket.create_connection((host, port), timeout=4) as scanner:
            scanner.settimeout(4)
            scanner.sendall(b"zINSTREAM\0")
            scanner.sendall(struct.pack("!I", len(data)) + data + b"\0\0\0\0")
            result = bytearray()
            while len(result) < 4096:
                chunk = scanner.recv(1024)
                if not chunk:
                    break
                result.extend(chunk)
                if b"\0" in result or b"\n" in result:
                    break
        response = result.decode("utf-8", errors="replace").strip("\0\r\n")
    except (OSError, ValueError, TimeoutError):
        if required:
            raise HTTPException(503, "Resume scanning is unavailable.") from None
        logger.warning("ClamAV scan failed while optional; proceeding with structural validation.")
        return
    if response.endswith(" FOUND"):
        raise HTTPException(422, "The resume did not pass the security scan.")
    if not response.endswith(" OK"):
        if required:
            raise HTTPException(503, "Resume scanning is unavailable.")
        logger.warning("Unexpected ClamAV response %r while optional; proceeding.", response)


class Resume(inquiries.Base):
    __tablename__ = "application_resumes"

    submission_id: Mapped[UUID] = mapped_column(ForeignKey("submissions.id", ondelete="CASCADE"), primary_key=True)
    file_data: Mapped[bytes] = mapped_column(LargeBinary)
    filename: Mapped[str] = mapped_column(String(255), nullable=False, default="resume.pdf", server_default="resume.pdf")
    content_type: Mapped[str] = mapped_column(
        String(120), nullable=False, default="application/pdf", server_default="application/pdf"
    )
    file_size: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    extracted_text: Mapped[str | None] = mapped_column(Text, nullable=True)


class Application(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: inquiries.ShortText
    email: inquiries.Email
    cover_letter: inquiries.Message
    cv: Annotated[str, StringConstraints(min_length=8, max_length=4 * ((MAX_RESUME_BYTES + 2) // 3))]
    cv_filename: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=255)] = None
    consent: Literal[True]


class ResumeSummary(BaseModel):
    filename: str
    content_type: str
    file_size: int
    extension: str
    previewable: bool
    extracted_text_preview: str


class JobApplicationBucket(BaseModel):
    slug: str
    title: str
    count: int


class AIScoringStatus(BaseModel):
    configured: bool
    endpoint_name: str | None = None
    provider_type: str | None = None


class ApplicationRecord(InquiryRecord):
    created_at: UtcDateTime
    reference_code: str
    resume: ResumeSummary
    match: MatchResult
    job_exists: bool = True


class ApplicationListPage(BaseModel):
    items: list[ApplicationRecord]
    has_next_page: bool
    total: int
    pending_count: int
    strong_match_count: int
    jobs: list[JobApplicationBucket]
    ai_scoring: AIScoringStatus


class JobSnapshot(BaseModel):
    slug: str
    title: str
    summary: str = ""
    body: str = ""
    job_location: str | None = None
    employment_type: str | None = None
    workplace_type: str | None = None
    exists: bool = True


class ApplicationDetail(ApplicationRecord):
    resume_text: str
    job: JobSnapshot
    ai_scoring: AIScoringStatus


class RescoreResponse(BaseModel):
    match: MatchResult
    used_external_ai: bool
    message: str


def require_careers_access(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]):
    if verified_role(credentials) not in {"super_admin", "admin", "hr_manager"}:
        raise HTTPException(403, "Your role does not allow application access.")


def _extension_for_resume(resume: Resume | None) -> str:
    if resume is None:
        return ".pdf"
    if resume.content_type == CONTENT_TYPES[".docx"]:
        return ".docx"
    if resume.content_type == CONTENT_TYPES[".doc"]:
        return ".doc"
    name = (resume.filename or "").lower()
    for ext in (".docx", ".doc", ".pdf"):
        if name.endswith(ext):
            return ext
    return ".pdf"


def _resolve_resume_text(resume: Resume | None) -> str:
    if resume is None:
        return ""
    if resume.extracted_text is not None:
        return resume.extracted_text
    if not resume.file_data:
        return ""
    ext = _extension_for_resume(resume)
    return extract_resume_text(resume.file_data, ext)  # type: ignore[arg-type]


def _resume_summary(resume: Resume | None, extracted_text: str) -> ResumeSummary:
    ext = _extension_for_resume(resume)
    filename = resume.filename if resume and resume.filename else f"resume{ext}"
    content_type = resume.content_type if resume and resume.content_type else CONTENT_TYPES.get(ext, "application/pdf")  # type: ignore[arg-type]
    file_size = resume.file_size if resume and resume.file_size else (len(resume.file_data) if resume and resume.file_data else 0)
    preview = extracted_text[:400].strip()
    if len(extracted_text) > 400:
        preview = preview.rstrip() + "…"
    return ResumeSummary(
        filename=filename,
        content_type=content_type,
        file_size=file_size,
        extension=ext.lstrip(".").upper(),
        previewable=content_type == "application/pdf",
        extracted_text_preview=preview,
    )


def _cached_ai_match(details: dict) -> MatchResult | None:
    raw = details.get("ai_match")
    if not isinstance(raw, dict):
        return None
    try:
        return MatchResult.model_validate(raw)
    except ValueError:
        return None


def _compute_match(submission: inquiries.Submission, job: Entry | None, resume_text: str) -> MatchResult:
    details = submission.details if isinstance(submission.details, dict) else {}
    cached = _cached_ai_match(details)
    if cached is not None:
        return cached
    return score_applicant_locally(
        job_title=job.title if job else str(details.get("job_title") or ""),
        job_summary=job.summary if job else "",
        job_body=job.body if job else "",
        job_technologies=job.technologies if job else None,
        cover_letter=str(details.get("cover_letter") or ""),
        resume_text=resume_text,
    )


def generate_application_reference_code(session: Session, now: datetime) -> str:
    """Generate the next sequential human-readable reference code (e.g. APP-2027-0001)."""
    year = now.astimezone(UTC).year
    prefix = f"APP-{year}-"
    existing = session.scalars(
        select(inquiries.Submission.reference_code).where(
            inquiries.Submission.reference_code.like(f"{prefix}%")
        )
    ).all()
    highest = 0
    for code in existing:
        if not code:
            continue
        match = re.fullmatch(rf"APP-{year}-(\d+)", code)
        if match:
            highest = max(highest, int(match.group(1)))
    return f"{prefix}{highest + 1:04d}"


def display_reference_code(row: inquiries.Submission) -> str:
    """Return the stored human-readable reference code, with a deterministic fallback for legacy records."""
    if row.reference_code:
        return row.reference_code
    details = row.details if isinstance(row.details, dict) else {}
    stored = details.get("reference_code")
    if isinstance(stored, str) and stored.strip():
        return stored.strip()
    year = _ensure_utc(row.created_at).year
    return f"APP-{year}-{str(row.id).split('-')[0][:6].upper()}"


def _ai_scoring_status(session: Session) -> AIScoringStatus:
    endpoint = get_active_matching_endpoint(session)
    if endpoint is None:
        return AIScoringStatus(configured=False)
    return AIScoringStatus(
        configured=True,
        endpoint_name=endpoint.name,
        provider_type=endpoint.provider_type,
    )


@router.post("/careers/{slug}/apply", status_code=201)
def apply(slug: Slug, application: Application, background_tasks: BackgroundTasks) -> inquiries.Receipt:
    try:
        data = base64.b64decode(application.cv, validate=True)
    except (ValueError, binascii.Error):
        raise HTTPException(
            422,
            "Invalid resume upload. Upload a valid PDF (.pdf) or Word (.doc, .docx) document.",
        ) from None

    try:
        parsed = validate_and_parse_resume(data, application.cv_filename)
    except ResumeValidationError as error:
        raise HTTPException(422, str(error)) from None

    scan_resume(data)

    reference = uuid4()
    now = datetime.now(UTC)
    reference_code = ""
    details: dict = {}
    for attempt in range(5):
        try:
            with Session(inquiries.engine) as session, session.begin():
                job = session.get(Entry, ("careers", slug), with_for_update=True)
                if job is None or not job.published or is_expired(job):
                    raise HTTPException(404, "This position is no longer open.")
                reference_code = generate_application_reference_code(session, now)
                details = application.model_dump(exclude={"cv", "cv_filename"})
                details.update(
                    job_title=job.title,
                    job_slug=slug,
                    reference_code=reference_code,
                    resume_filename=parsed.filename,
                    resume_content_type=parsed.content_type,
                    resume_size=parsed.file_size,
                )
                session.add(
                    inquiries.Submission(
                        id=reference,
                        kind="application",
                        reference_code=reference_code,
                        details=details,
                        created_at=now,
                    )
                )
                session.flush()
                session.add(
                    Resume(
                        submission_id=reference,
                        file_data=data,
                        filename=parsed.filename,
                        content_type=parsed.content_type,
                        file_size=parsed.file_size,
                        extracted_text=parsed.extracted_text,
                    )
                )
            break
        except IntegrityError:
            if attempt == 4:
                raise HTTPException(503, "Application storage is unavailable.") from None
            continue
        except SQLAlchemyError:
            raise HTTPException(503, "Application storage is unavailable.") from None

    background_tasks.add_task(
        notifications.notify_application_staff,
        reference,
        reference_code=reference_code,
        job_title=details["job_title"],
        applicant_name=application.name,
    )
    background_tasks.add_task(
        notifications.confirm_application,
        reference,
        application.email,
        details["job_title"],
        reference_code=reference_code,
        applicant_name=application.name,
    )
    return inquiries.Receipt(reference=reference, reference_code=reference_code)


@router.get("/admin/applications", dependencies=[Depends(require_careers_access)], response_model=ApplicationListPage)
def list_applications(
    response: Response,
    page: Page = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
    job_slug: Annotated[str | None, Query(max_length=100)] = None,
    status: Literal["all", "pending", "accepted", "declined"] = "all",
    sort: Literal["relevance", "newest"] = "relevance",
    search: Annotated[str | None, Query(max_length=160)] = None,
) -> ApplicationListPage:
    response.headers["Cache-Control"] = "no-store"
    try:
        with Session(inquiries.engine) as session:
            submissions = session.scalars(
                select(inquiries.Submission)
                .where(inquiries.Submission.kind == "application")
                .order_by(inquiries.Submission.created_at.desc(), inquiries.Submission.id.desc())
            ).all()

            resumes_by_id = {
                resume.submission_id: resume
                for resume in session.scalars(select(Resume)).all()
            }
            jobs_by_slug = {
                entry.slug: entry
                for entry in session.scalars(select(Entry).where(Entry.kind == "careers")).all()
            }
            ai_scoring = _ai_scoring_status(session)

            # Build job filter buckets across all applications before filtering.
            bucket_counts: dict[str, list] = {}
            for row in submissions:
                details = row.details if isinstance(row.details, dict) else {}
                slug_key = str(details.get("job_slug") or "")
                title_label = (
                    jobs_by_slug[slug_key].title
                    if slug_key in jobs_by_slug
                    else str(details.get("job_title") or slug_key or "Unspecified role")
                )
                key = slug_key or title_label
                if key not in bucket_counts:
                    bucket_counts[key] = [slug_key, title_label, 0]
                bucket_counts[key][2] += 1

            job_buckets = sorted(
                [
                    JobApplicationBucket(slug=slug_val, title=title_val, count=cnt)
                    for slug_val, title_val, cnt in bucket_counts.values()
                    if slug_val
                ],
                key=lambda item: (-item.count, item.title.lower()),
            )

            search_term = (search or "").strip().lower()
            normalized_slug = (job_slug or "").strip()

            enriched: list[ApplicationRecord] = []
            for row in submissions:
                details = row.details if isinstance(row.details, dict) else {}
                row_slug = str(details.get("job_slug") or "")
                decision = details.get("decision")

                if normalized_slug and row_slug != normalized_slug:
                    continue
                if status == "pending" and decision in {"accepted", "declined"}:
                    continue
                if status == "accepted" and decision != "accepted":
                    continue
                if status == "declined" and decision != "declined":
                    continue
                ref_code = display_reference_code(row)
                if search_term:
                    haystack = " ".join(
                        [
                            ref_code,
                            str(row.id),
                            *(str(details.get(k) or "") for k in ("name", "email", "job_title", "job_slug")),
                        ]
                    ).lower()
                    if search_term not in haystack:
                        continue

                resume = resumes_by_id.get(row.id)
                extracted_text = _resolve_resume_text(resume)
                job = jobs_by_slug.get(row_slug)
                match = _compute_match(row, job, extracted_text)

                enriched.append(
                    ApplicationRecord(
                        id=row.id,
                        kind=row.kind,
                        reference_code=ref_code,
                        details=details,
                        created_at=row.created_at,
                        reply_count=0,
                        latest_reply_at=None,
                        resume=_resume_summary(resume, extracted_text),
                        match=match,
                        job_exists=job is not None,
                    )
                )

            if sort == "relevance":
                enriched.sort(
                    key=lambda item: (
                        -item.match.score,
                        -item.created_at.timestamp(),
                        str(item.id),
                    )
                )
            else:
                enriched.sort(
                    key=lambda item: (-item.created_at.timestamp(), str(item.id))
                )

            total = len(enriched)
            pending_count = sum(
                1 for item in enriched if item.details.get("decision") not in {"accepted", "declined"}
            )
            strong_match_count = sum(1 for item in enriched if item.match.score >= 75)
            offset = (page - 1) * page_size
            page_items = enriched[offset:offset + page_size]

            return ApplicationListPage(
                items=page_items,
                has_next_page=offset + page_size < total,
                total=total,
                pending_count=pending_count,
                strong_match_count=strong_match_count,
                jobs=job_buckets,
                ai_scoring=ai_scoring,
            )
    except SQLAlchemyError:
        raise HTTPException(503, "Application storage is unavailable.") from None


@router.get("/admin/applications/{reference}", dependencies=[Depends(require_careers_access)], response_model=ApplicationDetail)
def get_application_detail(reference: UUID, response: Response) -> ApplicationDetail:
    response.headers["Cache-Control"] = "no-store"
    try:
        with Session(inquiries.engine) as session:
            row = session.get(inquiries.Submission, reference)
            if row is None or row.kind != "application":
                raise HTTPException(404, "Application not found.")
            details = row.details if isinstance(row.details, dict) else {}
            resume = session.get(Resume, reference)
            extracted_text = _resolve_resume_text(resume)
            job_slug = str(details.get("job_slug") or "")
            job = session.get(Entry, ("careers", job_slug)) if job_slug else None
            match = _compute_match(row, job, extracted_text)
            ai_scoring = _ai_scoring_status(session)

            job_snapshot = JobSnapshot(
                slug=job_slug,
                title=job.title if job else str(details.get("job_title") or "Role"),
                summary=job.summary if job else "",
                body=job.body if job else "",
                job_location=job.job_location if job else None,
                employment_type=job.employment_type if job else None,
                workplace_type=job.workplace_type if job else None,
                exists=job is not None,
            )

            return ApplicationDetail(
                id=row.id,
                kind=row.kind,
                reference_code=display_reference_code(row),
                details=details,
                created_at=row.created_at,
                reply_count=0,
                latest_reply_at=None,
                resume=_resume_summary(resume, extracted_text),
                match=match,
                job_exists=job is not None,
                resume_text=extracted_text,
                job=job_snapshot,
                ai_scoring=ai_scoring,
            )
    except SQLAlchemyError:
        raise HTTPException(503, "Application storage is unavailable.") from None


@router.get(
    "/admin/applications/by-reference/{reference_code}",
    dependencies=[Depends(require_careers_access)],
    response_model=ApplicationDetail,
)
def get_application_by_reference_code(reference_code: str, response: Response) -> ApplicationDetail:
    cleaned = reference_code.strip().upper()
    if not re.fullmatch(r"APP-\d{4}-[A-Z0-9]{4,12}", cleaned):
        raise HTTPException(404, "Application not found.")
    try:
        with Session(inquiries.engine) as session:
            row = session.scalar(
                select(inquiries.Submission).where(
                    inquiries.Submission.kind == "application",
                    inquiries.Submission.reference_code == cleaned,
                )
            )
            if row is None:
                raise HTTPException(404, "Application not found.")
            application_id = row.id
    except SQLAlchemyError:
        raise HTTPException(503, "Application storage is unavailable.") from None
    return get_application_detail(application_id, response)


@router.post(
    "/admin/applications/{reference}/score",
    dependencies=[Depends(require_careers_access)],
    response_model=RescoreResponse,
)
def rescore_application(reference: UUID, response: Response) -> RescoreResponse:
    response.headers["Cache-Control"] = "no-store"
    try:
        with Session(inquiries.engine) as session:
            row = session.get(inquiries.Submission, reference)
            if row is None or row.kind != "application":
                raise HTTPException(404, "Application not found.")
            details = dict(row.details) if isinstance(row.details, dict) else {}
            resume = session.get(Resume, reference)
            extracted_text = _resolve_resume_text(resume)
            job_slug = str(details.get("job_slug") or "")
            job = session.get(Entry, ("careers", job_slug)) if job_slug else None
            endpoint = get_active_matching_endpoint(session)
            if endpoint is not None:
                session.expunge(endpoint)
            job_title = job.title if job else str(details.get("job_title") or "")
            job_summary = job.summary if job else ""
            job_body = job.body if job else ""
            job_technologies = job.technologies if job else None
    except SQLAlchemyError:
        raise HTTPException(503, "Application storage is unavailable.") from None

    local_result = score_applicant_locally(
        job_title=job_title,
        job_summary=job_summary,
        job_body=job_body,
        job_technologies=job_technologies,
        cover_letter=str(details.get("cover_letter") or ""),
        resume_text=extracted_text,
    )

    if endpoint is None:
        return RescoreResponse(
            match=local_result,
            used_external_ai=False,
            message="Scored using the local fallback matching algorithm. Configure an external AI endpoint in Admin Settings to enable external AI scoring.",
        )

    final_result, used_ai = score_applicant_with_external_ai(
        endpoint=endpoint,
        job_title=job_title,
        job_summary=job_summary,
        job_body=job_body,
        cover_letter=str(details.get("cover_letter") or ""),
        resume_text=extracted_text,
        fallback=local_result,
    )

    if used_ai:
        try:
            with Session(inquiries.engine) as session, session.begin():
                application = session.get(inquiries.Submission, reference)
                if application is not None and application.kind == "application":
                    updated_details = {**(application.details or {}), "ai_match": final_result.model_dump(mode="json")}
                    session.execute(
                        update(inquiries.Submission)
                        .where(inquiries.Submission.id == reference)
                        .values(details=updated_details)
                    )
        except SQLAlchemyError:
            raise HTTPException(503, "Could not persist the AI match score.") from None
        return RescoreResponse(
            match=final_result,
            used_external_ai=True,
            message=f"Scored using external AI endpoint \"{endpoint.name}\".",
        )

    return RescoreResponse(
        match=local_result,
        used_external_ai=False,
        message=f"External AI endpoint \"{endpoint.name}\" did not return a valid score; fell back to the local matching algorithm.",
    )


class ApplicationDecision(BaseModel):
    outcome: Literal["accepted", "declined"]


@router.post("/admin/applications/{reference}/decision", dependencies=[Depends(require_careers_access)])
def decide_application(reference: UUID, decision: ApplicationDecision) -> dict[str, bool]:
    if not email_service.configured():
        raise HTTPException(503, {"code": "email_not_configured", "message": "Configure the API email sender before recording a decision."})

    try:
        with Session(inquiries.engine) as session, session.begin():
            application = session.get(inquiries.Submission, reference)
            if application is None or application.kind != "application":
                raise HTTPException(404, "Application not found.")
            details = application.details
            if details.get("decision"):
                raise HTTPException(409, "A decision has already been saved.")
            result = session.execute(
                update(inquiries.Submission)
                .where(
                    inquiries.Submission.id == reference,
                    inquiries.Submission.details["decision"].as_string().is_(None),
                )
                .values(details={**details, "decision": decision.outcome})
            )
            if result.rowcount != 1:
                raise HTTPException(409, "A decision has already been saved.")
    except SQLAlchemyError:
        raise HTTPException(503, "The decision could not be saved.") from None

    sent = notifications.send_application_decision(reference, details["email"], details["job_title"], decision.outcome)
    return {"email_sent": sent}


@router.get("/admin/applications/{reference}/cv", dependencies=[Depends(require_careers_access)])
def download_resume(reference: UUID, inline: bool = False) -> Response:
    try:
        with Session(inquiries.engine) as session:
            resume = session.get(Resume, reference)
            if resume is None:
                raise HTTPException(404, "Resume not found.")
            ext = _extension_for_resume(resume)
            filename = sanitize_filename(resume.filename, ext)  # type: ignore[arg-type]
            content_type = resume.content_type or CONTENT_TYPES.get(ext, "application/octet-stream")  # type: ignore[arg-type]
            if inline and content_type == "application/pdf":
                disposition = f'inline; filename="{filename}"'
                media_type = "application/pdf"
            else:
                disposition = f'attachment; filename="{filename}"'
                media_type = content_type
            return Response(
                resume.file_data,
                media_type=media_type,
                headers={
                    "Content-Disposition": disposition,
                    "X-Content-Type-Options": "nosniff",
                    "Cache-Control": "no-store",
                },
            )
    except SQLAlchemyError:
        raise HTTPException(503, "Application storage is unavailable.") from None
