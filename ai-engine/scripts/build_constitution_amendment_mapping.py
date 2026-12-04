"""Article-level mapping between the 1987 Constitution and the constitutional law of
9 May 2011 as reproduced in Le Moniteur No. 96 (19 June 2012).

Machine extraction only (OCR of the official DGB scan + the indexed 1987 text):
  * the amending formulas are detected in the OCR text ("L'article X se lit
    désormais comme suit", "Il est ajouté un article X", "... sont abrogés");
  * the amended text is copied exactly as OCR produced it, never corrected;
  * an article number repaired from an obvious OCR error (e.g. "Z11") is flagged;
  * every row is LEGAL_REVIEW_PENDING: nothing here is a legal conclusion.

Usage (from ai-engine/, demo database running, .env.demo at the repository root):
  .venv/Scripts/python.exe scripts/build_constitution_amendment_mapping.py \
      data/document-artifacts/constitution-haiti-amendment-2011/run-20261203-ocr \
      data/document-artifacts/constitution-amendment-crosswalk/run-20261203 \
      ../docs/legal-review/CONSTITUTION_1987_2011_ARTICLE_COMPARISON.csv
"""

from __future__ import annotations

import csv
import json
import os
import re
import subprocess
import sys
from pathlib import Path

AMENDMENT_SHA256 = "3932f6a3a9c808f978839aed820456b12e9a39578c7da84574bf8da8efa74ccb"
CONSTITUTION_1987_SHA256 = "aa09a9c5d3d979b69dc84f3624a375a22e1226bd167c22d322b2adc7ff351221"
BODY_PAGES = range(6, 21)  # Article 1 of the amending law (p. 6) to the entry-into-force clause (p. 20)
_HEADER = re.compile(r"(?i)(MONI[TI]EUR|No[.:]?\s*96\s*-|Mardi 19 Juin)")
_ID = r"([0-9IlZJ][0-9A-Za-z]*(?:\s?[.,]\s?[0-9]+)*(?:\s?(?:bis|ter))?(?:[.,][0-9]+)*|1er|premier)"
MARKERS = [
    ("AMENDED", re.compile(r"(?i)\bL\W{0,2}\s*article\s+" + _ID + r"\s+se\s+l\S{1,2}t\s+d\S+sormais")),
    ("AMENDED_PREAMBLE", re.compile(r"(?i)\bLe\s+pr\S+ambule\s+de\s+la\s+Constitution\s+se\s+lit")),
    ("ADDED", re.compile(r"(?i)\b\S{1,3}\s+\S{2,3}\s+ajout\S{1,2}\s+\S{2}\s+article\s+" + _ID + r"\s+qui\s+se\s+lit")),
    ("REPEALED", re.compile(r"(?i)\b(?:Les|L\W{0,2})\s*articles?\s+([0-9.,\set]+?)\s+de\s+la\s+Consti\S+\s+de\s+1987\s+(?:sont|est)\s+\S{0,2}brog")),
    ("ADDED_CHAPTER", re.compile(r"(?m)^\s*\S?\s*[Aa]rticle\s+J?(190\s?(?:bis|ter)(?:[.,]\s?\d+)?)\s*[.\-]")),
    ("END", re.compile(r"(?i)Le\s+pr\S+sent\s+amendement\s+apr\S+s\s+publication")),
]
_FORMULA_TAIL = re.compile(r"^\s*(?:d\S+sormais\s+)?comme\s+\S{3,5}\s*:?")
OCR_NUMBER_FIXES = {"Z11": "211", "11,1": "11.1", "J190ter.4": "190ter.4", "190ter,10": "190ter.10"}


def normalize(raw: str) -> tuple[str, bool]:
    raw = raw.strip().rstrip(".")
    fixed = OCR_NUMBER_FIXES.get(raw.replace(" ", ""))
    if fixed:
        return fixed, True
    value = raw.replace(" ", "").replace(",", ".")
    if value.lower() in ("1er", "premier"):
        return "1", False
    if not re.fullmatch(r"\d+(?:\.\d+)*(?:bis|ter)?(?:\.\d+)*", value):
        return value, True
    return value, False


def db_key(article: str) -> str:
    return article.replace(".", "-")


def load_pages(run_dir: Path) -> list[tuple[int, str]]:
    rows = [json.loads(line) for line in (run_dir / "extracted-pages.jsonl").read_text(encoding="utf-8").splitlines()]
    pages = []
    for row in rows:
        if row["pdf_page"] in BODY_PAGES:
            lines = [l for l in row["text_original"].splitlines() if not _HEADER.search(l)]
            pages.append((row["pdf_page"], "\n".join(lines)))
    return pages


def load_1987() -> dict[str, dict]:
    sql = ("SELECT c.article_number, min(c.page_start), max(c.page_end), "
           "string_agg(c.text_original, E'\\n' ORDER BY c.part_index) FROM demo.chunk c "
           "JOIN demo.source s ON s.id = c.source_id WHERE s.corpus_id = 'CONSTITUTIONAL_RAG' "
           "AND c.article_number IS NOT NULL GROUP BY c.article_number")
    out = subprocess.run(["docker", "exec", "juripredict-demo-pg", "psql", "-U", "postgres", "-d", "juripredict_demo_test",
                          "-AtF", "\x1f", "-R", "\x1e", "-c", sql], capture_output=True, text=True, encoding="utf-8", check=True)
    articles = {}
    for record in filter(None, out.stdout.split("\x1e")):
        number, start, end, text = record.strip("\n").split("\x1f")
        articles[number] = {"pages": f"{start}-{end}" if start != end else start, "text": " ".join(text.split())}
    return articles


def main() -> None:
    run_dir, out_dir, csv_path = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    pages = load_pages(run_dir)
    text, offsets = "", []
    for page, body in pages:
        offsets.append((len(text), page))
        text += body + "\n"

    def page_at(pos: int) -> int:
        return [p for start, p in offsets if start <= pos][-1]

    found = []
    for kind, pattern in MARKERS:
        for match in pattern.finditer(text):
            found.append((match.start(), match.end(), kind, match.group(1) if pattern.groups else None))
    found.sort()
    entries = []
    for index, (start, end, kind, raw) in enumerate(found):
        if kind == "END":
            continue
        following = found[index + 1][0] if index + 1 < len(found) else len(text)
        # Drop the rest of the amending formula ("désormais comme suit :"); the
        # legal text after it is kept exactly as OCR produced it.
        body = _FORMULA_TAIL.sub("", text[end:following], count=1).strip(" :\n")
        page = page_at(start)
        if kind == "REPEALED":
            for item in re.split(r"\s*,\s*|\s+et\s+", raw.strip()):
                if item:
                    number, fixed = normalize(item)
                    entries.append({"article": number, "type": "REPEALED", "page_2012": page, "amended_text": "",
                                    "number_ocr_fixed": fixed, "formula": " ".join(text[start:end].split())})
            continue
        if kind == "AMENDED_PREAMBLE":
            number, fixed = "Préambule", False
        else:
            number, fixed = normalize(raw)
        if kind == "ADDED_CHAPTER":
            # The heading line itself is part of the new article's text.
            body = " ".join(text[start:following].split())
            kind = "ADDED"
        entries.append({"article": number, "type": "AMENDED" if kind.startswith("AMENDED") else kind,
                        "page_2012": page, "amended_text": " ".join(body.split()), "number_ocr_fixed": fixed,
                        "formula": " ".join(text[start:end].split())})

    original = load_1987()
    touched = {}
    for entry in entries:
        key = db_key(entry["article"])
        source = original.get(key)
        entry["text_1987"] = source["text"] if source else ""
        entry["page_1987"] = source["pages"] if source else ""
        if entry["type"] in ("AMENDED", "REPEALED") and not source and entry["article"] != "Préambule":
            entry["note"] = "Article absent du texte de 1987 indexé (segmentation ou numérotation à vérifier)."
        elif entry["type"] == "ADDED" and source:
            entry["note"] = "Article déclaré « ajouté » mais un article de même numéro existe dans le texte de 1987 indexé."
        else:
            entry["note"] = ""
        touched[key] = entry
    for key, source in original.items():
        if key not in touched:
            entries.append({"article": key.replace("-", "."), "type": "UNCHANGED", "page_2012": "", "amended_text": "",
                            "number_ocr_fixed": False, "formula": "", "text_1987": source["text"],
                            "page_1987": source["pages"],
                            "note": "Aucune formule de modification détectée par OCR ; absence de modification non confirmée."})

    def sort_key(entry):
        parts = re.findall(r"\d+|bis|ter", entry["article"])
        return [int(p) if p.isdigit() else (0.5 if p == "bis" else 0.7) for p in parts] or [0]

    entries.sort(key=sort_key)
    for entry in entries:
        entry["extraction_status"] = (
            "OCR_NUMBER_CORRECTED_NEEDS_CHECK" if entry["number_ocr_fixed"]
            else "MACHINE_EXTRACTED_UNREVIEWED" if entry["type"] != "UNCHANGED"
            else "NO_CHANGE_DETECTED_UNREVIEWED"
        )
        entry["legal_review"] = "LEGAL_REVIEW_PENDING"

    out_dir.mkdir(parents=True, exist_ok=False)
    counts = {}
    for entry in entries:
        counts[entry["type"]] = counts.get(entry["type"], 0) + 1
    (out_dir / "amendment-mapping.json").write_text(json.dumps({
        "report_version": "juripredict-amendment-mapping/v2",
        "sources": {"constitution_1987_sha256": CONSTITUTION_1987_SHA256, "amendment_2012_sha256": AMENDMENT_SHA256,
                    "amendment_ocr_run": str(run_dir).replace(os.sep, "/")},
        "status": "MACHINE_EXTRACTED_LEGAL_REVIEW_PENDING",
        "counts": counts,
        "entries": entries,
    }, ensure_ascii=False, indent=1), encoding="utf-8")
    csv_path.parent.mkdir(parents=True, exist_ok=True)
    with csv_path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(["article", "texte_1987", "texte_modifie_2012", "type_modification", "page_pdf_1987",
                         "page_pdf_moniteur_96", "statut_extraction", "revue_juridique", "formule_detectee", "note"])
        for e in entries:
            writer.writerow([e["article"], e["text_1987"], e["amended_text"], e["type"], e["page_1987"], e["page_2012"],
                             e["extraction_status"], e["legal_review"], e["formula"], e["note"]])
    print(json.dumps(counts))


if __name__ == "__main__":
    main()
