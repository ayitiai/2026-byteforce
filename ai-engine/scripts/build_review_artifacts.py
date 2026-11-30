"""Build reproducible, non-OCR diagnostics for a PDF under legal review."""
import argparse
from datetime import datetime, timezone
from hashlib import sha256
import importlib.util
import json
from pathlib import Path
import shutil
import sys

from pypdf import PdfReader


def write_json(path: Path, value: dict) -> None:
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--pdf", type=Path, required=True)
    parser.add_argument("--attestation", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--expected-pages", type=int, default=214)
    args = parser.parse_args()

    pdf = args.pdf.resolve(strict=True)
    attestation_path = args.attestation.resolve(strict=True)
    output = args.output_dir.resolve()
    attestation = json.loads(attestation_path.read_text(encoding="utf-8"))
    claimed = attestation["document"]["sha256"].lower()
    digest = sha256()
    with pdf.open("rb") as stream:
        signature = stream.read(8)
        if not signature.startswith(b"%PDF-"):
            raise ValueError("Input does not have a PDF signature")
        digest.update(signature)
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    actual = digest.hexdigest()
    if actual != claimed:
        raise ValueError("PDF SHA-256 does not match the review attestation; no artifacts written")

    reader = PdfReader(str(pdf), strict=True)
    if reader.is_encrypted:
        raise ValueError("Encrypted PDF; no artifacts written")
    page_count = len(reader.pages)
    if page_count != args.expected_pages:
        raise ValueError(f"Expected {args.expected_pages} pages, found {page_count}; no artifacts written")

    output.mkdir(parents=True, exist_ok=True)
    workspace_root = Path(__file__).resolve().parents[2]
    page_rows = []
    no_text_pages = []
    for page_number, page in enumerate(reader.pages, start=1):
        native_text = page.extract_text(extraction_mode="layout") or ""
        text_sha = sha256(native_text.encode("utf-8")).hexdigest()
        has_text = bool(native_text.strip())
        if not has_text:
            no_text_pages.append(page_number)
        page_rows.append({
            "source_id": attestation["document"]["source_id"],
            "document_version": attestation["document"]["title"],
            "pdf_page": page_number,
            "native_text_status": "present" if has_text else "no_text_extractable",
            "native_text_char_count": len(native_text.strip()),
            "native_text_sha256": text_sha,
            "ocr_status": "not_run_engine_unavailable",
            "ocr_text": None,
            "visual_comparison": "not_performed_no_pdf_renderer",
        })

    (output / "source.sha256").write_text(f"{actual}  {pdf.name}\n", encoding="ascii")
    with (output / "extracted-pages.jsonl").open("w", encoding="utf-8", newline="\n") as stream:
        for row in page_rows:
            stream.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
    # No segment row is fabricated: the empty JSONL records that no segmentation
    # has been generated from OCR text or reviewed page boundaries.
    (output / "segmentation.jsonl").write_text("", encoding="utf-8")

    ocr_candidates = ["tesseract", "ocrmypdf", "pdftoppm", "pdftotext", "mutool", "magick"]
    available_tools = {name: shutil.which(name) for name in ocr_candidates}
    python_ocr_packages = {
        name: importlib.util.find_spec(name) is not None
        for name in ("pytesseract", "easyocr", "paddleocr", "ocrmypdf", "pypdfium2", "fitz", "cv2")
    }
    report = {
        "report_version": "juripredict-document-quality/v1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source_id": attestation["document"]["source_id"],
        "document_version": attestation["document"]["title"],
        "input_pdf": pdf.name,
        "input_bytes": pdf.stat().st_size,
        "sha256": actual,
        "sha256_matches_attestation": actual == claimed,
        "remote_mirror_byte_match": "not_checked",
        "page_count": page_count,
        "expected_page_count": args.expected_pages,
        "page_count_check": "pass",
        "native_text_pages": page_count - len(no_text_pages),
        "pages_without_native_text": no_text_pages,
        "ocr": {
            "reviewer_attestation": attestation["reviewer_attestation"]["ocr"],
            "pipeline_status": "not_run",
            "engine_available": any(available_tools[name] for name in ("tesseract", "ocrmypdf")),
            "tools": available_tools,
            "python_packages": python_ocr_packages,
            "potential_ocr_error_check": "not_assessed_no_ocr_output",
        },
        "segmentation": {
            "reviewer_attestation": attestation["reviewer_attestation"]["structure"],
            "status": "not_created_no_ocr_text_or_reviewer_page_map",
            "segment_count": 0,
            "article_number_gaps_or_duplicates": "not_assessed",
            "article_order": "not_assessed",
            "paragraph_order": "not_assessed",
        },
        "sample_page_comparison": {
            "status": "not_performed",
            "reason": "No PDF renderer or OCR engine is installed; page images were not produced.",
            "recommended_pages": [1, 4, 5, 214],
        },
        "human_review_required_pages": no_text_pages,
        "legal_statuses": {
            "authenticity": attestation["reviewer_attestation"]["authenticity"],
            "legal_status": "pending_legal_review",
            "rag_eligible": False,
        },
        "artifacts": {
            "manifest": "manifest.json",
            "source_hash": "source.sha256",
            "pages": "extracted-pages.jsonl",
            "segmentation": "segmentation.jsonl",
            "segmentation_bytes": 0,
            "quality_report": "quality-report.json",
            "availability": {
                "manifest": "created",
                "source_hash": "created",
                "pages": "created_native_text_diagnostics_only_no_ocr_text",
                "segmentation": "empty_no_segments_generated",
                "quality_report": "created",
            },
        },
        "required_next_steps": [
            "Install and pin a local PDF renderer and a French OCR engine/model; do not send this legal PDF to a third-party OCR service.",
            "Render all pages at a documented resolution and retain renderer/model versions and per-page OCR confidence.",
            "Compare a representative page sample (including pages 1, 4, 5 and 214) visually with the original before accepting OCR.",
            "Create reviewed article/paragraph/page segmentation; detect gaps, duplicates and ordering anomalies without reconstructing text by inference.",
            "Have a qualified reviewer resolve every low-confidence page and verify that the attestation applies to these exact SHA-256 bytes.",
        ],
    }
    write_json(output / "manifest.json", {
        "manifest_version": "juripredict-document-manifest/v1",
        "generated_at": report["generated_at"],
        "source_id": report["source_id"],
        "document_version": report["document_version"],
        "source_pdf_name": pdf.name,
        "source_pdf_path": str(pdf.relative_to(workspace_root)).replace("\\", "/"),
        "source_bytes": pdf.stat().st_size,
        "source_sha256": actual,
        "attestation_path": str(attestation_path.relative_to(workspace_root)).replace("\\", "/"),
        "attestation_record_id": attestation["record_id"],
        "attestation_sha256": sha256(attestation_path.read_bytes()).hexdigest(),
        "source_reference_url": attestation["document"].get("source_url"),
        "source_host_classification": attestation["document"].get("source_host_classification"),
        "reviewer": attestation["reviewer_attestation"].get("reviewer"),
        "reviewer_claims": {
            key: attestation["reviewer_attestation"].get(key)
            for key in ("authenticity", "claimed_legal_status", "ocr", "structure")
        },
        "page_count": page_count,
        "authenticity": "pending",
        "legal_status": "pending_legal_review",
        "rag_eligible": False,
    })
    write_json(output / "quality-report.json", report)
    print(json.dumps({
        "status": "diagnostic_artifacts_written",
        "page_count": page_count,
        "native_text_pages": page_count - len(no_text_pages),
        "pages_without_native_text": len(no_text_pages),
        "sha256_matches_attestation": True,
        "output_dir": str(output),
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
