"""Compares the article segmentation of two extractions of the 1987 Constitution.

Runs the demo segmenter (app/demo/segmentation.py, unchanged rules) on each
extracted-pages.jsonl and reports: article passages found, numbers repaired,
unresolved passages, duplicates, gaps in the 1-298 sequence, and whether the
articles targeted by the 2011 amendment (amendment mapping) are found under
their own number. Nothing is written to the database.

Usage (from ai-engine/):
  .venv/Scripts/python.exe scripts/constitution_segmentation_report.py OLD_PAGES NEW_PAGES OUT_JSON
"""

import json
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.demo.segmentation import apply_header_corrections, segment_pages  # noqa: E402

MAPPING = Path(__file__).resolve().parents[1] / "data/document-artifacts/constitution-amendment-crosswalk/run-20261203/amendment-mapping.json"
# Articles the first index could not find under their own number (CONSTITUTION_ARTICLE_MAPPING.md §4).
PREVIOUSLY_MISSING = ["12-1", "15", "68", "111-6", "127", "129-6", "149", "149-1", "227", "264-2", "267-2", "292"]


def analyse(pages_path: Path) -> dict:
    rows = [json.loads(line) for line in pages_path.read_text(encoding="utf-8").splitlines() if line.strip()]
    corrections_path = pages_path.parent / "header-corrections.json"
    # A run with an image-checked correction table is segmented as the index builds it.
    if corrections_path.exists():
        passages = segment_pages([(r["pdf_page"], r["text_original"]) for r in rows], strip_noise=True)
        passages = apply_header_corrections(passages, json.loads(corrections_path.read_text(encoding="utf-8"))["corrections"])
    else:
        passages = segment_pages([(r["pdf_page"], r["text_original"]) for r in rows])
    numbers = [p.article_number for p in passages if p.article_number]
    counts = Counter(numbers)
    mains = {int(n.split("-")[0]) for n in numbers if n.split("-")[0].isdigit()}
    targeted = sorted({e["article"].replace(".", "-") for e in json.loads(MAPPING.read_text(encoding="utf-8"))["entries"]
                       if e["type"] in ("AMENDED", "REPEALED") and e["article"] != "Préambule"})
    found = set(numbers)
    return {
        "pages_file": str(pages_path).replace("\\", "/"),
        "passages": len(passages),
        "article_passages": len(numbers),
        "distinct_articles": len(found),
        "parsed": sum(1 for p in passages if p.article_number_status == "parsed"),
        "repaired": sum(1 for p in passages if p.article_number_status == "repaired"),
        "unresolved": sum(1 for p in passages if p.article_number_status == "unresolved"),
        "duplicates": sorted(n for n, c in counts.items() if c > 1),
        "missing_main_numbers_1_298": [n for n in range(1, 299) if n not in mains],
        "amendment_targets_found": f"{sum(1 for a in targeted if a in found)}/{len(targeted)}",
        "amendment_targets_missing": [a for a in targeted if a not in found],
        "previously_missing_now_found": [a for a in PREVIOUSLY_MISSING if a in found],
        "previously_missing_still_missing": [a for a in PREVIOUSLY_MISSING if a not in found],
        "unresolved_headers": [p.article_label for p in passages if p.article_number_status == "unresolved"][:40],
    }


def main() -> None:
    old, new = analyse(Path(sys.argv[1])), analyse(Path(sys.argv[2]))
    Path(sys.argv[3]).write_text(json.dumps({"old": old, "new": new}, ensure_ascii=False, indent=1), encoding="utf-8")
    for key in ("passages", "distinct_articles", "parsed", "repaired", "unresolved", "amendment_targets_found"):
        print(f"{key:28} old={old[key]!s:10} new={new[key]!s:10}")
    print("missing 1-298 (old):", len(old["missing_main_numbers_1_298"]), old["missing_main_numbers_1_298"][:40])
    print("missing 1-298 (new):", len(new["missing_main_numbers_1_298"]), new["missing_main_numbers_1_298"][:40])
    print("duplicates new:", new["duplicates"][:20])
    print("12 previously missing, now found:", new["previously_missing_now_found"])
    print("still missing:", new["previously_missing_still_missing"])
    print("amendment targets missing (new):", new["amendment_targets_missing"])


if __name__ == "__main__":
    main()
