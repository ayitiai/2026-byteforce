"""Create per-file traceability artifacts for PDFs downloaded from the DGB."""
import argparse
from collections import Counter
from datetime import datetime, timezone
from hashlib import sha256
import importlib.util
import json
from pathlib import Path
import re
import shutil

from pypdf import PdfReader

ARTICLE = re.compile(r"(?im)^\s*Article\s+([0-9]+(?:\s*(?:bis|ter|quater))?)\b\s*[.:—–-]?\s*")


def digest(path: Path) -> str:
    hasher = sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            hasher.update(block)
    return hasher.hexdigest()


def write_json(path: Path, value: dict) -> None:
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--pdf", type=Path, required=True)
    parser.add_argument("--document-id", required=True)
    parser.add_argument("--title", required=True)
    parser.add_argument("--version", required=True)
    parser.add_argument("--source-url", required=True)
    parser.add_argument("--expected-pages", type=int, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--compare", action="append", default=[], metavar="LABEL=PATH")
    parser.add_argument("--text-layer-note", action="append", default=[])
    args = parser.parse_args()

    pdf = args.pdf.resolve(strict=True)
    workspace = Path(__file__).resolve().parents[2]
    try:
        relative_pdf = pdf.relative_to(workspace).as_posix()
    except ValueError as exc:
        raise ValueError("Official PDF must be stored within the workspace for reproducible provenance") from exc
    actual_hash = digest(pdf)
    with pdf.open("rb") as stream:
        if not stream.read(8).startswith(b"%PDF-"):
            raise ValueError("Source file lacks a PDF signature")
    reader = PdfReader(str(pdf), strict=True)
    if reader.is_encrypted:
        raise ValueError("Encrypted PDF; no artifacts generated")
    if len(reader.pages) != args.expected_pages:
        raise ValueError(f"Expected {args.expected_pages} pages, found {len(reader.pages)}")

    comparisons = []
    for item in args.compare:
        label, separator, raw_path = item.partition("=")
        if not separator or not label or not raw_path:
            raise ValueError("Comparisons must use LABEL=PATH")
        other = Path(raw_path).resolve(strict=True)
        other_hash = digest(other)
        comparisons.append({
            "label": label,
            "path": str(other),
            "bytes": other.stat().st_size,
            "sha256": other_hash,
            "byte_identical": other_hash == actual_hash,
        })

    pages: list[dict] = []
    joined_markers: list[tuple[int, str, int]] = []
    empty_pages: list[int] = []
    image_pages: list[int] = []
    replacement_pages: list[int] = []
    replacement_count = 0
    for page_no, page in enumerate(reader.pages, start=1):
        text = page.extract_text(extraction_mode="layout") or ""
        image_count = len(page.images)
        if image_count:
            image_pages.append(page_no)
        page_replacements = text.count("\ufffd")
        replacement_count += page_replacements
        if not text.strip():
            empty_pages.append(page_no)
        if page_replacements:
            replacement_pages.append(page_no)
        for match in ARTICLE.finditer(text):
            joined_markers.append((page_no, match.group(1).replace(" ", "").lower(), match.start()))
        pages.append({
            "document_id": args.document_id,
            "document_version": args.version,
            "pdf_page": page_no,
            "extraction_method": "pypdf_native_text_layout",
            "native_text_status": "present" if text.strip() else "no_text_extractable",
            "embedded_image_count": image_count,
            "text_char_count": len(text.strip()),
            "text_sha256": sha256(text.encode("utf-8")).hexdigest(),
            "replacement_character_count": page_replacements,
            "ocr_status": "not_run",
            "text_original": text,
        })

    numbers = [item[1] for item in joined_markers]
    number_counts = Counter(numbers)
    duplicates = {key: count for key, count in number_counts.items() if count > 1}
    numeric = [int(match.group(1)) for item in joined_markers if (match := re.fullmatch(r"(\d+)", item[1]))]
    gaps = []
    if numeric:
        gaps = sorted(set(range(min(numeric), max(numeric) + 1)) - set(numeric))
    extraction_quality = (
        "needs_ocr"
        if empty_pages
        else "needs_review_unicode_replacements"
        if replacement_count
        else "native_text_present_quality_not_validated"
    )
    if empty_pages and len(image_pages) == len(pages):
        representation = "scanned_image_pages_no_native_text"
    elif len(image_pages) == len(pages) and len(empty_pages) == 0:
        representation = "hybrid_scanned_images_and_embedded_text"
    elif not image_pages and len(empty_pages) == 0:
        representation = "born_digital_text"
    else:
        representation = "mixed_or_partial"
    ocr_tools = {name: shutil.which(name) for name in ("tesseract", "ocrmypdf", "pdftoppm", "mutool", "magick")}
    ocr_packages = {name: importlib.util.find_spec(name) is not None for name in ("pytesseract", "easyocr", "paddleocr", "pypdfium2", "fitz", "cv2")}
    output = args.output_dir.resolve()
    output.mkdir(parents=True, exist_ok=True)
    (output / "source.sha256").write_text(f"{actual_hash}  {pdf.name}\n", encoding="ascii")
    with (output / "extracted-pages.jsonl").open("w", encoding="utf-8", newline="\n") as stream:
        for item in pages:
            stream.write(json.dumps(item, ensure_ascii=False, separators=(",", ":")) + "\n")

    # Article-marker regex hits are diagnostic candidates only. A legal segment
    # requires a reviewed extraction and page map; none is accepted automatically.
    segments = []
    with (output / "segmentation.jsonl").open("w", encoding="utf-8", newline="\n") as stream:
        for item in segments:
            stream.write(json.dumps(item, ensure_ascii=False, separators=(",", ":")) + "\n")

    now = datetime.now(timezone.utc).isoformat()
    manifest = {
        "manifest_version": "juripredict-legal-source/v1",
        "generated_at": now,
        "document_id": args.document_id,
        "title": args.title,
        "document_version": args.version,
        "official_source_url": args.source_url,
        "source_pdf_path": relative_pdf,
        "source_bytes": pdf.stat().st_size,
        "source_sha256": actual_hash,
        "page_count": len(pages),
        "technical_source_provenance": "downloaded_directly_from_the_official_DGB_host",
        "digital_signature_verified": False,
        "redistribution_rights": "The DGB PDF is publicly downloadable; no separate redistribution license was established. Copies remain in this workspace and are not served by the Frontend.",
        "legal_status": "pending_legal_review",
        "rag_eligible": False,
    }
    quality = {
        "report_version": "juripredict-document-quality/v1",
        "generated_at": now,
        "document_id": args.document_id,
        "document_version": args.version,
        "source_sha256": actual_hash,
        "page_count": len(pages),
        "expected_page_count": args.expected_pages,
        "page_count_check": "pass",
        "source_comparisons": comparisons,
        "native_text_pages": len(pages) - len(empty_pages),
        "pages_without_native_text": empty_pages,
        "document_representation": representation,
        "pages_with_embedded_images": image_pages,
        "text_replacement_characters": replacement_count,
        "pages_with_replacement_characters": replacement_pages,
        "extraction_quality": extraction_quality,
        "text_layer_sample_review": {
            "method": "pypdf text-layer excerpt inspection only; no visual comparison to rendered original",
            "findings": args.text_layer_note,
        },
        "ocr": {
            "status": "not_run",
            "tools": ocr_tools,
            "python_packages": ocr_packages,
            "ocr_accuracy": "not_measured",
            "visual_page_comparison": "not_performed_no_renderer",
        },
        "structure": {
            "status": "not_validated_no_reviewed_segmentation",
            "article_marker_candidate_count": len(joined_markers),
            "accepted_segment_count": len(segments),
            "candidate_article_number_gaps_unverified": gaps if joined_markers else "not_assessed_no_markers",
            "candidate_duplicate_markers_unverified": duplicates if joined_markers else "not_assessed_no_markers",
            "article_number_gaps": "not_assessed_extraction_not_validated",
            "duplicate_article_numbers": "not_assessed_extraction_not_validated",
            "article_order": "not_assessed_extraction_not_validated",
            "paragraph_order": "not_assessed",
        },
        "human_review_required_pages": list(range(1, len(pages) + 1)),
        "attestation_transfer": "none; existing reviewer attestation was not file-hash-specific and was not transferred to this PDF",
        "authenticity": "official_source_origin_verified; no digital signature checked",
        "legal_status": "pending_legal_review",
        "redistribution_rights": "public availability verified; redistribution license not established",
        "rag_eligible": False,
        "limitations": [
            "Visual comparison could not be performed because no local PDF renderer is installed.",
            "Native text presence does not establish transcription accuracy; replacement glyphs are reported, not repaired.",
            "Article and paragraph sequencing require human review; no legal consolidation is generated.",
        ],
    }
    write_json(output / "manifest.json", manifest)
    write_json(output / "quality-report.json", quality)
    print(json.dumps({
        "document_id": args.document_id,
        "pages": len(pages),
        "sha256": actual_hash,
        "native_text_pages": quality["native_text_pages"],
        "representation": representation,
        "replacement_chars": replacement_count,
        "article_markers": len(joined_markers),
        "article_marker_candidates": len(joined_markers),
        "segments": len(segments),
        "comparisons": comparisons,
        "output_dir": str(output),
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
