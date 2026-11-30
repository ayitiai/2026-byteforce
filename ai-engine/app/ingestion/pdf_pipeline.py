from hashlib import sha256
from pathlib import Path
from datetime import datetime, timezone
from pypdf import PdfReader
from pypdf.errors import PdfReadError
from app.document_processing.models import (
    ExtractedPage,
    IngestionRecord,
    IngestionStatus,
    OCRStatus,
    SourceMetadata,
)


class PDFValidationError(ValueError):
    pass


def ingest_pdf(path: Path, source: SourceMetadata, *, max_bytes: int, max_pages: int) -> IngestionRecord:
    """Validate and extract a PDF without modifying it or invoking OCR/indexing."""
    if not path.is_file():
        raise PDFValidationError("PDF file does not exist")
    size = path.stat().st_size
    if size < 8 or size > max_bytes:
        raise PDFValidationError("PDF size is outside configured limits")
    digest = sha256()
    with path.open("rb") as original:
        signature = original.read(8)
        if not signature.startswith(b"%PDF-"):
            raise PDFValidationError("File signature is not PDF")
        digest.update(signature)
        for block in iter(lambda: original.read(1024 * 1024), b""):
            digest.update(block)
    try:
        reader = PdfReader(str(path), strict=True)
        if reader.is_encrypted:
            raise PDFValidationError("Encrypted PDFs are not accepted")
        count = len(reader.pages)
        if count < 1 or count > max_pages:
            raise PDFValidationError("PDF page count is outside configured limits")
        pages: list[ExtractedPage] = []
        for number, page in enumerate(reader.pages, start=1):
            text = page.extract_text(extraction_mode="layout") or ""
            pages.append(ExtractedPage(
                page_number=number,
                text=text,
                text_sha256=sha256(text.encode("utf-8")).hexdigest(),
                text_char_count=len(text.strip()),
                has_native_text=bool(text.strip()),
            ))
    except PDFValidationError:
        raise
    except (PdfReadError, ValueError, KeyError, OSError) as exc:
        raise PDFValidationError("PDF could not be parsed safely") from exc

    source.source_sha256 = digest.hexdigest()
    native_pages = sum(1 for page in pages if page.has_native_text)
    full_text = native_pages == count
    return IngestionRecord(
        source=source,
        original_filename=path.name,
        byte_size=size,
        page_count=count,
        ingestion_status=IngestionStatus.EXTRACTED if full_text else IngestionStatus.NEEDS_REVIEW,
        status_history=[
            IngestionStatus.RECEIVED,
            IngestionStatus.VALIDATED,
            IngestionStatus.EXTRACTING,
            IngestionStatus.EXTRACTED if full_text else IngestionStatus.NEEDS_REVIEW,
        ],
        extraction_method="pypdf_native_text" if full_text else "pypdf_native_text_partial_or_scan",
        ocr_status=OCRStatus.NOT_REQUIRED if full_text else OCRStatus.PENDING_HUMAN_REVIEW,
        pages=pages,
        warnings=[] if full_text else [
            "Une ou plusieurs pages sont sans couche texte exploitable; OCR non exécuté.",
            "Transcription et structure à faire vérifier humainement avant chunking.",
        ],
    )


def approve_extraction_for_chunking(record: IngestionRecord, *, reviewer: str) -> IngestionRecord:
    if not reviewer.strip():
        raise ValueError("A named reviewer is required")
    if record.ingestion_status not in {IngestionStatus.EXTRACTED, IngestionStatus.NEEDS_REVIEW}:
        raise ValueError("Only extracted records can be reviewed")
    if any(not page.has_native_text for page in record.pages):
        raise ValueError("OCR/scanned pages require reviewed transcription before chunking")
    record.ingestion_status = IngestionStatus.READY_FOR_CHUNKING
    record.status_history.append(IngestionStatus.READY_FOR_CHUNKING)
    record.human_reviewed_by = reviewer.strip()
    record.human_reviewed_at = datetime.now(timezone.utc)
    return record
