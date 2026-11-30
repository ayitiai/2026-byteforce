"""Stable package boundary for the existing offline document pipeline.

The implementation remains in ``app.ingestion`` to preserve imports used by
current CLI/tests; no API uploads or persistent ingestion jobs are exposed.
"""

from app.ingestion.pdf_pipeline import (
    PDFValidationError,
    approve_extraction_for_chunking,
    ingest_pdf,
)

__all__ = ["PDFValidationError", "approve_extraction_for_chunking", "ingest_pdf"]
