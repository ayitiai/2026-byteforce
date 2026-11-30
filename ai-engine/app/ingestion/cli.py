import argparse
import json
from pathlib import Path
from app.core.config import Settings
from app.document_processing.models import SourceMetadata
from app.ingestion.pdf_pipeline import ingest_pdf
from app.ingestion.pdf_pipeline import PDFValidationError


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract a PDF into a reviewable JSON artifact; does not OCR or index.")
    parser.add_argument("pdf", type=Path)
    parser.add_argument("--metadata", type=Path, required=True, help="UTF-8 JSON containing source identity/provenance")
    parser.add_argument("--output", type=Path, required=True, help="Output artifact path; original PDF is read-only")
    args = parser.parse_args()
    metadata = SourceMetadata.model_validate_json(args.metadata.read_text(encoding="utf-8"))
    settings = Settings.from_env()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    try:
        record = ingest_pdf(args.pdf, metadata, max_bytes=settings.max_pdf_bytes, max_pages=settings.max_pdf_pages)
    except PDFValidationError:
        args.output.write_text(json.dumps({
            "source_id": metadata.source_id,
            "original_filename": args.pdf.name,
            "ingestion_status": "failed",
            "failure_stage": "validation_or_extraction",
            "error_code": "pdf_rejected",
        }, indent=2), encoding="utf-8")
        raise SystemExit(2)
    args.output.write_text(record.model_dump_json(indent=2), encoding="utf-8")
    print(json.dumps({"status": record.ingestion_status.value, "pages": record.page_count, "sha256": record.source.source_sha256}, ensure_ascii=False))


if __name__ == "__main__":
    main()
