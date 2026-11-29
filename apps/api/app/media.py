"""Images that staff upload for product cards (icons, pictures).

Files are stored in the database so they survive container rebuilds and need no extra
volume. Only raster formats are accepted (no SVG), identified by their file signature.
"""

from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Path, Request, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel
from sqlalchemy import DateTime, LargeBinary, String
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import inquiries
from app.admin import bearer, verified_role

router = APIRouter(prefix="/api/v1", tags=["media"])
MAX_BYTES = 5 * 1024 * 1024
UPLOAD_ROLES = frozenset({"super_admin", "admin", "content_editor"})


class MediaFile(inquiries.Base):
    __tablename__ = "media_files"

    id: Mapped[UUID] = mapped_column(primary_key=True)
    content_type: Mapped[str] = mapped_column(String(40))
    data: Mapped[bytes] = mapped_column(LargeBinary)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class MediaUpload(BaseModel):
    id: UUID
    url: str


def sniff(data: bytes) -> str | None:
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def media_uploader(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> str:
    role = verified_role(credentials)
    if role not in UPLOAD_ROLES:
        raise HTTPException(403, "Your role does not allow uploading images.")
    return role


@router.post("/admin/media", response_model=MediaUpload, status_code=201, dependencies=[Depends(media_uploader)])
async def upload(request: Request) -> MediaUpload:
    data = await request.body()
    if not data:
        raise HTTPException(422, "The image file is empty.")
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Images must be 5 MB or smaller.")
    content_type = sniff(data)
    if content_type is None:
        raise HTTPException(415, "Upload a PNG, JPEG, WebP, or GIF image.")
    media_id = uuid4()
    try:
        with Session(inquiries.engine) as session, session.begin():
            session.add(MediaFile(id=media_id, content_type=content_type, data=data, created_at=datetime.now(timezone.utc)))
    except SQLAlchemyError:
        raise HTTPException(503, "Image storage is unavailable.") from None
    return MediaUpload(id=media_id, url=f"/media/{media_id}")


@router.get("/media/{media_id}")
def download(media_id: Annotated[UUID, Path()]) -> Response:
    try:
        with Session(inquiries.engine) as session:
            row = session.get(MediaFile, media_id)
            if row is None:
                raise HTTPException(404, "Image not found.")
            content_type, data = row.content_type, row.data
    except SQLAlchemyError:
        raise HTTPException(503, "Image storage is unavailable.") from None
    return Response(data, media_type=content_type, headers={
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
    })
