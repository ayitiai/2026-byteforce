"""OCR a scanned legal PDF into a new, unreviewed page artifact (hackathon demo).

Usage:
  python scripts/ocr_document.py <pdf> <expected_sha256> <document_id> <output_dir> [--workers N] [--dpi 300]

- Refuses to run if the PDF SHA-256 differs from the expected value.
- Never modifies the PDF or any existing artifact; writes only into <output_dir>,
  which must not already contain an extracted-pages.jsonl.
- Resumable: per-page results are cached in <output_dir>/pages/.
- Every page is marked ocr_review_status="unreviewed". OCR text is NOT legally
  verified and must not be presented as an authentic transcription.

Requires Tesseract (TESSERACT_CMD or default install path) with the "fra"
model in TESSDATA_PREFIX, plus pytesseract and pypdfium2.
"""

import argparse
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import sys

DEFAULT_TESSERACT = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
EXTRACTION_METHOD = "tesseract_ocr_fra"


def _file_sha256(path: Path) -> str:
    digest = sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def _ocr_page(args: tuple[str, int, int, str, bool]) -> dict:
    pdf_path, index, dpi, cache_dir, with_boxes = args
    cache = Path(cache_dir) / f"{index + 1:04d}.json"
    if cache.is_file():
        return json.loads(cache.read_text(encoding="utf-8"))
    os.environ.setdefault("OMP_THREAD_LIMIT", "1")
    import pypdfium2
    import pytesseract

    pytesseract.pytesseract.tesseract_cmd = os.environ.get("TESSERACT_CMD", DEFAULT_TESSERACT)
    document = pypdfium2.PdfDocument(pdf_path)
    try:
        image = document[index].render(scale=dpi / 72).to_pil().convert("L")
    finally:
        document.close()
    data = pytesseract.image_to_data(image, lang="fra", output_type=pytesseract.Output.DICT)
    text = pytesseract.image_to_string(image, lang="fra")
    confidences = [float(c) for c, w in zip(data["conf"], data["text"]) if w.strip() and float(c) >= 0]
    record = {
        "pdf_page": index + 1,
        "extraction_method": EXTRACTION_METHOD,
        "ocr_dpi": dpi,
        "ocr_mean_word_confidence": round(sum(confidences) / len(confidences), 2) if confidences else None,
        "ocr_word_count": len(confidences),
        "ocr_review_status": "unreviewed",
        "text_char_count": len(text.strip()),
        "text_sha256": sha256(text.encode("utf-8")).hexdigest(),
        "text_original": text,
    }
    if with_boxes:
        # Word geometry, needed to re-associate multi-column layouts (header
        # column / text column) without guessing from reading order.
        record["page_width"], record["page_height"] = image.size
        record["words"] = [
            [data["text"][i], data["left"][i], data["top"][i], data["width"][i], data["height"][i],
             round(float(data["conf"][i]), 1), data["block_num"][i], data["par_num"][i], data["line_num"][i]]
            for i in range(len(data["text"])) if data["text"][i].strip()
        ]
    cache.write_text(json.dumps(record, ensure_ascii=False), encoding="utf-8")
    return record


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("expected_sha256")
    parser.add_argument("document_id")
    parser.add_argument("output_dir", type=Path)
    parser.add_argument("--workers", type=int, default=3)
    parser.add_argument("--dpi", type=int, default=300)
    parser.add_argument("--with-boxes", action="store_true", help="store word bounding boxes per page")
    args = parser.parse_args()

    actual = _file_sha256(args.pdf)
    if actual != args.expected_sha256.lower():
        sys.exit(f"SHA-256 mismatch: refusing to OCR an unexpected file ({actual})")
    output = args.output_dir
    if (output / "extracted-pages.jsonl").exists():
        sys.exit("Output already contains extracted-pages.jsonl; use a new run directory")
    cache_dir = output / "pages"
    cache_dir.mkdir(parents=True, exist_ok=True)

    import pypdfium2
    import pytesseract

    pytesseract.pytesseract.tesseract_cmd = os.environ.get("TESSERACT_CMD", DEFAULT_TESSERACT)
    document = pypdfium2.PdfDocument(str(args.pdf))
    page_count = len(document)
    document.close()
    started = datetime.now(timezone.utc)
    jobs = [(str(args.pdf), index, args.dpi, str(cache_dir), args.with_boxes) for index in range(page_count)]
    pages: list[dict] = []
    with ProcessPoolExecutor(max_workers=max(1, args.workers)) as pool:
        for record in pool.map(_ocr_page, jobs):
            pages.append(record)
            print(f"page {record['pdf_page']}/{page_count} conf={record['ocr_mean_word_confidence']}", flush=True)

    with (output / "extracted-pages.jsonl").open("w", encoding="utf-8") as handle:
        for record in pages:
            handle.write(json.dumps({"document_id": args.document_id, **record}, ensure_ascii=False) + "\n")
    confidences = [p["ocr_mean_word_confidence"] for p in pages if p["ocr_mean_word_confidence"] is not None]
    manifest = {
        "manifest_version": "juripredict-ocr-run/v1",
        "document_id": args.document_id,
        "input_pdf": args.pdf.name,
        "source_sha256": actual,
        "page_count": page_count,
        "extraction_method": EXTRACTION_METHOD,
        "tesseract_version": str(pytesseract.get_tesseract_version()),
        "tesseract_language": "fra",
        "dpi": args.dpi,
        "started_at": started.isoformat(),
        "finished_at": datetime.now(timezone.utc).isoformat(),
        "mean_page_confidence": round(sum(confidences) / len(confidences), 2) if confidences else None,
        "pages_below_70_confidence": [p["pdf_page"] for p in pages if (p["ocr_mean_word_confidence"] or 0) < 70],
        "ocr_review_status": "unreviewed",
        "legal_verification": "not_verified",
        "notice": "Automatic OCR. Not reviewed by a human. Not an authentic or verified legal text.",
    }
    (output / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: manifest[k] for k in ("page_count", "mean_page_confidence")}))


if __name__ == "__main__":
    main()
