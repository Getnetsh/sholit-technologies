"""Resume validation and plain-text extraction for PDF, DOC, and DOCX files.

Uses only the Python standard library with bounded memory and decompression limits
to prevent zip bombs and malformed stream issues.
"""

import io
import os
import re
import xml.etree.ElementTree as ET
import zipfile
import zlib
from dataclasses import dataclass
from typing import Literal

MAX_RESUME_BYTES = 5 * 1024 * 1024  # 5 MiB
MAX_EXTRACTED_CHARS = 40_000
MAX_DOCX_ENTRIES = 500
MAX_DOCX_UNCOMPRESSED = 25 * 1024 * 1024
MAX_PDF_STREAM_BYTES = 2 * 1024 * 1024
MAX_PDF_TOTAL_DECOMPRESSED = 10 * 1024 * 1024

ResumeExtension = Literal[".pdf", ".doc", ".docx"]

CONTENT_TYPES: dict[ResumeExtension, str] = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".doc": "application/msword",
}

OLE2_MAGIC = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
ZIP_MAGIC = b"PK\x03\x04"

UNSUPPORTED_TYPE_ERROR = (
    "Unsupported file type. Upload a valid PDF (.pdf) or Word (.doc, .docx) document."
)
FILE_TOO_LARGE_ERROR = (
    "Resume file is too large. Upload a PDF or Word document of 5 MB or less."
)
EMPTY_FILE_ERROR = "The uploaded resume file is empty."


class ResumeValidationError(ValueError):
    """Raised when an uploaded resume fails format, size, or structural checks."""


@dataclass(frozen=True)
class ParsedResume:
    filename: str
    extension: ResumeExtension
    content_type: str
    file_size: int
    extracted_text: str


def sanitize_filename(raw_name: str | None, extension: ResumeExtension) -> str:
    """Return a safe, download-friendly filename preserving the validated extension."""
    if not raw_name or not isinstance(raw_name, str):
        return f"resume{extension}"
    base = os.path.basename(raw_name.replace("\\", "/")).strip()
    base = re.sub(r"[\x00-\x1f\x7f\"'<>|:*?]+", "", base)
    stem, _ = os.path.splitext(base)
    stem = re.sub(r"[^A-Za-z0-9._ -]+", "_", stem).strip(" ._")
    if not stem:
        stem = "resume"
    return f"{stem[:140]}{extension}"


def _is_valid_pdf(data: bytes) -> bool:
    head = data[:32]
    if head.startswith(b"\xef\xbb\xbf"):
        head = head[3:]
    head = head.lstrip(b" \t\r\n")
    if not head.startswith(b"%PDF-"):
        return False
    # ISO 32000-1 specifies %%EOF appears near the end of the file (within last 1024-2048 bytes).
    tail = data[-2048:] if len(data) > 2048 else data
    return b"%%EOF" in tail


def _validate_docx_archive(data: bytes) -> bool:
    if not data.startswith(ZIP_MAGIC):
        return False
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            infos = archive.infolist()
            if not infos or len(infos) > MAX_DOCX_ENTRIES:
                return False
            total_uncompressed = 0
            names: set[str] = set()
            for info in infos:
                name = info.filename
                if name.startswith(("/", "\\")) or ".." in name.split("/"):
                    return False
                if info.file_size < 0:
                    return False
                total_uncompressed += info.file_size
                if total_uncompressed > MAX_DOCX_UNCOMPRESSED:
                    return False
                names.add(name)
            return "[Content_Types].xml" in names and "word/document.xml" in names
    except (zipfile.BadZipFile, OSError, ValueError):
        return False


def _is_valid_doc(data: bytes) -> bool:
    return len(data) >= 512 and data.startswith(OLE2_MAGIC)


def detect_resume_format(data: bytes, filename: str | None = None) -> ResumeExtension:
    """Detect and validate the resume format by magic bytes, structure, and optional filename."""
    if not data:
        raise ResumeValidationError(EMPTY_FILE_ERROR)
    if len(data) > MAX_RESUME_BYTES:
        raise ResumeValidationError(FILE_TOO_LARGE_ERROR)

    claimed_ext: str | None = None
    if filename and isinstance(filename, str) and filename.strip():
        _, ext = os.path.splitext(filename.strip().lower())
        if ext:
            if ext not in CONTENT_TYPES:
                raise ResumeValidationError(UNSUPPORTED_TYPE_ERROR)
            claimed_ext = ext

    detected: ResumeExtension | None = None
    if _is_valid_pdf(data):
        detected = ".pdf"
    elif _validate_docx_archive(data):
        detected = ".docx"
    elif _is_valid_doc(data):
        detected = ".doc"

    if detected is None:
        raise ResumeValidationError(UNSUPPORTED_TYPE_ERROR)

    if claimed_ext is not None and claimed_ext != detected:
        raise ResumeValidationError(
            f"The file content does not match its {claimed_ext} extension. "
            "Upload a valid PDF (.pdf) or Word (.doc, .docx) document."
        )

    return detected


def _normalize_extracted_text(text: str) -> str:
    text = text.replace("\x00", " ").replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", text)
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.split("\n")]
    compact: list[str] = []
    blank_run = 0
    for line in lines:
        if line:
            compact.append(line)
            blank_run = 0
        else:
            blank_run += 1
            if blank_run == 1 and compact:
                compact.append("")
    return "\n".join(compact).strip()[:MAX_EXTRACTED_CHARS]


def _extract_docx_text(data: bytes) -> str:
    chunks: list[str] = []
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            xml_targets = [
                name for name in archive.namelist()
                if name == "word/document.xml"
                or re.fullmatch(r"word/(?:header|footer)\d*\.xml", name)
            ]
            # Order headers -> document -> footers for natural reading order.
            xml_targets.sort(key=lambda n: (0 if "header" in n else 1 if n == "word/document.xml" else 2, n))
            for target in xml_targets:
                raw_xml = archive.read(target)
                if len(raw_xml) > MAX_DOCX_UNCOMPRESSED:
                    continue
                root = ET.fromstring(raw_xml)
                parts: list[str] = []
                for elem in root.iter():
                    tag = elem.tag.rsplit("}", 1)[-1]
                    if tag == "t" and elem.text:
                        parts.append(elem.text)
                    elif tag == "tab":
                        parts.append("\t")
                    elif tag in {"br", "cr"} or tag == "p":
                        parts.append("\n")
                    elif tag == "tc":
                        parts.append(" ")
                chunks.append("".join(parts))
    except (zipfile.BadZipFile, ET.ParseError, OSError, ValueError):
        return ""
    return _normalize_extracted_text("\n".join(chunks))


def _decode_pdf_literal(raw: bytes) -> str:
    out = bytearray()
    i = 0
    n = len(raw)
    escapes = {
        ord("n"): ord("\n"),
        ord("r"): ord("\r"),
        ord("t"): ord("\t"),
        ord("b"): ord("\b"),
        ord("f"): ord("\f"),
        ord("("): ord("("),
        ord(")"): ord(")"),
        ord("\\"): ord("\\"),
    }
    while i < n:
        ch = raw[i]
        if ch == ord("\\") and i + 1 < n:
            nxt = raw[i + 1]
            if nxt in escapes:
                out.append(escapes[nxt])
                i += 2
                continue
            if nxt in (ord("\r"), ord("\n")):
                i += 2
                if nxt == ord("\r") and i < n and raw[i] == ord("\n"):
                    i += 1
                continue
            if ord("0") <= nxt <= ord("7"):
                oct_digits = bytes([nxt])
                i += 2
                for _ in range(2):
                    if i < n and ord("0") <= raw[i] <= ord("7"):
                        oct_digits += bytes([raw[i]])
                        i += 1
                    else:
                        break
                out.append(int(oct_digits, 8) & 0xFF)
                continue
            out.append(nxt)
            i += 2
            continue
        out.append(ch)
        i += 1
    if out.startswith(b"\xfe\xff"):
        return out[2:].decode("utf-16-be", errors="ignore")
    try:
        return out.decode("utf-8")
    except UnicodeDecodeError:
        return out.decode("cp1252", errors="ignore")


def _decode_pdf_hex(raw: bytes) -> str:
    cleaned = re.sub(rb"\s+", b"", raw)
    if len(cleaned) % 2 == 1:
        cleaned += b"0"
    try:
        decoded = bytes.fromhex(cleaned.decode("ascii"))
    except ValueError:
        return ""
    if decoded.startswith(b"\xfe\xff"):
        return decoded[2:].decode("utf-16-be", errors="ignore")
    # Heuristic: detect UTF-16BE without BOM when alternating zero bytes dominate.
    if len(decoded) >= 4 and len(decoded) % 2 == 0 and decoded[0::2].count(0) > len(decoded) // 4:
        return decoded.decode("utf-16-be", errors="ignore")
    try:
        return decoded.decode("utf-8")
    except UnicodeDecodeError:
        return decoded.decode("cp1252", errors="ignore")


def _extract_pdf_text_operators(stream: bytes) -> list[str]:
    pieces: list[str] = []
    i = 0
    n = len(stream)

    def read_literal(pos: int) -> tuple[bytes, int]:
        depth = 1
        start = pos + 1
        j = start
        while j < n and depth > 0:
            b = stream[j]
            if b == ord("\\"):
                j += 2
                continue
            if b == ord("("):
                depth += 1
            elif b == ord(")"):
                depth -= 1
            j += 1
        return stream[start:j - 1], j

    while i < n:
        # Look for text strings followed by Tj / ' / " or arrays followed by TJ.
        b = stream[i]
        if b == ord("("):
            lit, end = read_literal(i)
            rest = stream[end:end + 16].lstrip()
            if rest.startswith((b"Tj", b"'", b'"')):
                text = _decode_pdf_literal(lit)
                if text:
                    pieces.append(text)
                if rest.startswith((b"'", b'"')):
                    pieces.append("\n")
            i = end
            continue
        if b == ord("<") and i + 1 < n and stream[i + 1] != ord("<"):
            close = stream.find(b">", i + 1)
            if close != -1 and close - i < 8192:
                rest = stream[close + 1:close + 17].lstrip()
                if rest.startswith((b"Tj", b"'", b'"')):
                    text = _decode_pdf_hex(stream[i + 1:close])
                    if text:
                        pieces.append(text)
                i = close + 1
                continue
        if b == ord("["):
            # Scan array up to matching ] followed by TJ.
            j = i + 1
            arr_parts: list[str] = []
            limit = min(n, i + 32768)
            while j < limit and stream[j] != ord("]"):
                cb = stream[j]
                if cb == ord("("):
                    lit, j = read_literal(j)
                    arr_parts.append(_decode_pdf_literal(lit))
                elif cb == ord("<") and j + 1 < limit and stream[j + 1] != ord("<"):
                    close = stream.find(b">", j + 1, limit)
                    if close == -1:
                        break
                    arr_parts.append(_decode_pdf_hex(stream[j + 1:close]))
                    j = close + 1
                elif cb == ord("-") or ord("0") <= cb <= ord("9"):
                    num_start = j
                    j += 1
                    while j < limit and (ord("0") <= stream[j] <= ord("9") or stream[j] == ord(".")):
                        j += 1
                    try:
                        kern = float(stream[num_start:j])
                        if kern <= -140:
                            arr_parts.append(" ")
                    except ValueError:
                        pass
                else:
                    j += 1
            if j < limit and stream[j] == ord("]"):
                rest = stream[j + 1:j + 16].lstrip()
                if rest.startswith(b"TJ") and arr_parts:
                    pieces.append("".join(arr_parts))
                i = j + 1
                continue
        if stream[i:i + 2] in (b"T*", b"Td", b"TD") and pieces and pieces[-1] != "\n":
            pieces.append("\n")
        i += 1
    return pieces


def _extract_pdf_text(data: bytes) -> str:
    streams: list[bytes] = []
    total_decompressed = 0

    for match in re.finditer(rb"stream\r?\n(.*?)\r?\nendstream", data, flags=re.DOTALL):
        raw_stream = match.group(1)
        if not raw_stream:
            continue
        header_window = data[max(0, match.start() - 300):match.start()]
        if b"FlateDecode" in header_window:
            if total_decompressed >= MAX_PDF_TOTAL_DECOMPRESSED:
                continue
            try:
                decompressor = zlib.decompressobj()
                inflated = decompressor.decompress(raw_stream, MAX_PDF_STREAM_BYTES)
                total_decompressed += len(inflated)
                streams.append(inflated)
            except zlib.error:
                continue
        else:
            streams.append(raw_stream[:MAX_PDF_STREAM_BYTES])

    # Also inspect raw data if a simple PDF places text operators directly without streams.
    if not streams:
        streams.append(data[:MAX_PDF_STREAM_BYTES])

    collected: list[str] = []
    for stream in streams:
        if b"BT" in stream or b"Tj" in stream or b"TJ" in stream:
            collected.extend(_extract_pdf_text_operators(stream))
            collected.append("\n")

    return _normalize_extracted_text(" ".join(collected))


_DOC_NOISE_PATTERNS = re.compile(
    r"^(?:Root Entry|WordDocument|1Table|0Table|Data|CompObj|SummaryInformation|"
    r"DocumentSummaryInformation|MsoDataStore|Microsoft Word|Normal\.dotm|"
    r"Times New Roman|Calibri|Cambria|Arial|Helvetica|Symbol|Wingdings|"
    r"Heading \d+|Default Paragraph Font|Table Normal|No List|Hyperlink)$",
    re.IGNORECASE,
)


def _extract_doc_text(data: bytes) -> str:
    """Extract readable text runs from a legacy OLE2 .doc binary file."""
    fragments: list[str] = []
    seen: set[str] = set()

    # UTF-16LE text runs (Word 97-2003 stores Unicode body text in UTF-16LE).
    for match in re.finditer(rb"(?:[\x20-\x7e\t\r\n]\x00){6,}", data):
        decoded = match.group(0).decode("utf-16-le", errors="ignore").strip()
        if len(decoded) >= 6 and not _DOC_NOISE_PATTERNS.match(decoded):
            key = decoded.lower()
            if key not in seen:
                seen.add(key)
                fragments.append(decoded)

    # ASCII / CP1252 text runs (Word 97-2003 also compresses ANSI paragraphs to 8-bit).
    for match in re.finditer(rb"[\x20-\x7e\t\r\n]{12,}", data):
        decoded = match.group(0).decode("cp1252", errors="ignore").strip()
        if (
            len(decoded) >= 12
            and not _DOC_NOISE_PATTERNS.match(decoded)
            and re.search(r"[A-Za-z]{3,}", decoded)
            and "bjbj" not in decoded.lower()
        ):
            key = decoded.lower()
            if key not in seen:
                seen.add(key)
                fragments.append(decoded)

    return _normalize_extracted_text("\n".join(fragments))


def extract_resume_text(data: bytes, extension: ResumeExtension) -> str:
    """Extract plain text from already-validated resume bytes."""
    if extension == ".docx":
        return _extract_docx_text(data)
    if extension == ".pdf":
        return _extract_pdf_text(data)
    if extension == ".doc":
        return _extract_doc_text(data)
    return ""


def validate_and_parse_resume(data: bytes, filename: str | None = None) -> ParsedResume:
    """Validate format/size/structure and extract searchable plain text from a resume."""
    extension = detect_resume_format(data, filename)
    clean_name = sanitize_filename(filename, extension)
    extracted = extract_resume_text(data, extension)
    return ParsedResume(
        filename=clean_name,
        extension=extension,
        content_type=CONTENT_TYPES[extension],
        file_size=len(data),
        extracted_text=extracted,
    )
