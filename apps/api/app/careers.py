import base64
import binascii
import os
import socket
import struct
from datetime import datetime, timezone
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, ConfigDict, StringConstraints
from sqlalchemy import ForeignKey, LargeBinary, select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import email_service, inquiries, notifications
from app.admin import InquiryPage, InquiryRecord, bearer, verified_role
from app.content import Entry, Page, Slug, is_expired

router = APIRouter(prefix="/api/v1", tags=["careers"])
MAX_PDF = 512 * 1024


def scan_resume(data: bytes) -> None:
    host = os.getenv("CLAMAV_HOST", "").strip()
    required = os.getenv("RESUME_SCAN_REQUIRED", "").strip().lower() in {"1", "true", "yes"}
    if not host:
        if required:
            raise HTTPException(503, "Resume scanning is unavailable.")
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
        raise HTTPException(503, "Resume scanning is unavailable.") from None
    if response.endswith(" FOUND"):
        raise HTTPException(422, "The resume did not pass the security scan.")
    if not response.endswith(" OK"):
        raise HTTPException(503, "Resume scanning is unavailable.")


class Resume(inquiries.Base):
    __tablename__ = "application_resumes"

    submission_id: Mapped[UUID] = mapped_column(ForeignKey("submissions.id", ondelete="CASCADE"), primary_key=True)
    file_data: Mapped[bytes] = mapped_column(LargeBinary)


class Application(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: inquiries.ShortText
    email: inquiries.Email
    cover_letter: inquiries.Message
    cv: Annotated[str, StringConstraints(min_length=8, max_length=4 * ((MAX_PDF + 2) // 3))]
    consent: Literal[True]


def require_careers_access(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]):
    if verified_role(credentials) not in {"super_admin", "admin", "hr_manager"}:
        raise HTTPException(403, "Your role does not allow application access.")


@router.post("/careers/{slug}/apply", status_code=201)
def apply(slug: Slug, application: Application, background_tasks: BackgroundTasks) -> inquiries.Receipt:
    try:
        data = base64.b64decode(application.cv, validate=True)
    except (ValueError, binascii.Error):
        raise HTTPException(422, "Upload a valid PDF resume.") from None
    if len(data) > MAX_PDF or not data.startswith(b"%PDF-") or not data.rstrip().endswith(b"%%EOF"):
        raise HTTPException(422, "Upload a PDF resume of 512 KiB or less.")
    scan_resume(data)

    reference = uuid4()
    try:
        with Session(inquiries.engine) as session, session.begin():
            job = session.get(Entry, ("careers", slug), with_for_update=True)
            if job is None or not job.published or is_expired(job):
                raise HTTPException(404, "This position is no longer open.")
            details = application.model_dump(exclude={"cv"})
            details.update(job_title=job.title, job_slug=slug)
            session.add(inquiries.Submission(id=reference, kind="application", details=details, created_at=datetime.now(timezone.utc)))
            session.flush()
            session.add(Resume(submission_id=reference, file_data=data))
    except SQLAlchemyError:
        raise HTTPException(503, "Application storage is unavailable.") from None
    background_tasks.add_task(notifications.notify_application_staff, reference)
    background_tasks.add_task(notifications.confirm_application, reference, application.email, details["job_title"])
    return inquiries.Receipt(reference=reference)


@router.get("/admin/applications", dependencies=[Depends(require_careers_access)])
def list_applications(response: Response, page: Page = 1) -> InquiryPage:
    response.headers["Cache-Control"] = "no-store"
    query = select(inquiries.Submission).where(inquiries.Submission.kind == "application").order_by(
        inquiries.Submission.created_at.desc(), inquiries.Submission.id.desc()
    ).offset((page - 1) * 25).limit(26)
    try:
        with Session(inquiries.engine) as session:
            records = session.scalars(query).all()
            return InquiryPage(items=[InquiryRecord.model_validate(row, from_attributes=True) for row in records[:25]],
                               has_next_page=len(records) > 25)
    except SQLAlchemyError:
        raise HTTPException(503, "Application storage is unavailable.") from None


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
def download_resume(reference: UUID) -> Response:
    try:
        with Session(inquiries.engine) as session:
            resume = session.get(Resume, reference)
            if resume is None:
                raise HTTPException(404, "Resume not found.")
            return Response(resume.file_data, media_type="application/octet-stream", headers={
                "Content-Disposition": 'attachment; filename="resume.pdf"',
                "X-Content-Type-Options": "nosniff",
                "Cache-Control": "no-store",
            })
    except SQLAlchemyError:
        raise HTTPException(503, "Application storage is unavailable.") from None
