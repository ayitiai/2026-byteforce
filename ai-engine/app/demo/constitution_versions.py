"""Which version of a constitutional article a question needs.

The demo corpus holds two constitutional sources:
  * the 1987 Constitution as published in 1987 (historical text for the articles
    the 2011 constitutional law amended or repealed);
  * a DERIVED consolidation of the provisions of the constitutional law of
    9 May 2011 as reproduced in Le Moniteur No. 96 (19 June 2012): OCR text,
    unreviewed, status DERIVED_CONSOLIDATED_TEXT_PENDING_JURIST_REVIEW.

Rules:
  * by default (current-law question) an amended 1987 article is replaced by its
    2012 wording, and a repealed 1987 article is not used: the superseded text
    must not outrank the amended one;
  * a question that explicitly asks for the original 1987 wording gets the 1987
    text only;
  * the article-level classification comes from the machine-extracted mapping
    (scripts/build_constitution_amendment_mapping.py), pending legal review.
"""

from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path

AMENDMENT_SOURCE_KEY = "constitution-haiti-amendment-2011-derived"
BASE_SOURCE_KEY = "constitution-haiti-1987"
AMENDMENT_STATUS = "DERIVED_CONSOLIDATED_TEXT_PENDING_JURIST_REVIEW"
AMENDMENT_TITLE = (
    "Constitution de 1987 amendée — loi constitutionnelle du 9 mai 2011 (Le Moniteur n° 96, 19 juin 2012) — "
    "texte consolidé dérivé, non officiel"
)
MAPPING_PATH = (
    Path(__file__).resolve().parents[2]
    / "data/document-artifacts/constitution-amendment-crosswalk/run-20261203/amendment-mapping.json"
)

_ORIGINAL_1987 = re.compile(
    r"(?i)(version\s+(?:originale|initiale|d'origine|de\s+1987)|texte\s+(?:original|initial|d'origine)|"
    r"\ben\s+1987\b|\bde\s+1987\s+(?:avant|non\s+amend)|\bavant\s+(?:la\s+r[ée]vision|l'amendement|l'amendement|2011|2012)|"
    r"\banvan\s+amandman|\bv[eè]syon\s+1987)"
)


@lru_cache(maxsize=1)
def amendment_classes(path: Path = MAPPING_PATH) -> dict[str, frozenset[str]]:
    """Article numbers (database format, e.g. "32-1") by type of change; empty if no mapping."""
    try:
        entries = json.loads(path.read_text(encoding="utf-8"))["entries"]
    except (OSError, ValueError, KeyError):
        return {"AMENDED": frozenset(), "REPEALED": frozenset(), "ADDED": frozenset()}
    classes: dict[str, set[str]] = {"AMENDED": set(), "REPEALED": set(), "ADDED": set()}
    for entry in entries:
        if entry["type"] in classes and entry["article"] != "Préambule":
            classes[entry["type"]].add(entry["article"].replace(".", "-"))
    return {key: frozenset(value) for key, value in classes.items()}


def wants_original_1987(question: str) -> bool:
    return bool(_ORIGINAL_1987.search(question))


def is_amendment(passage: dict) -> bool:
    return passage.get("source_key") == AMENDMENT_SOURCE_KEY


def select_versions(passages: list[dict], question: str, amended_passages: dict[str, dict]) -> tuple[list[dict], list[str]]:
    """Applies the version rules to ranked passages.

    `amended_passages` maps an article number to its 2012 passage (fetched by the
    caller for the amended 1987 articles found in `passages`). Returns the
    passages to use and the repealed 1987 articles that were set aside.
    """
    classes = amendment_classes()
    original = wants_original_1987(question)
    selected: list[dict] = []
    repealed: list[str] = []
    seen: set[str] = set()
    for passage in passages:
        if passage.get("corpus_id") != "CONSTITUTIONAL_RAG":
            chosen = passage
        elif is_amendment(passage):
            if original:
                continue
            chosen = passage
        else:
            number = passage.get("article_number")
            if original or not number:
                chosen = passage
            elif number in classes["REPEALED"]:
                repealed.append(number)
                continue
            elif number in classes["AMENDED"] and number in amended_passages:
                # Same rank, current wording.
                chosen = {**amended_passages[number], **{k: passage[k] for k in ("rrf_score",) if k in passage}}
            else:
                chosen = passage
        if chosen["chunk_id"] in seen:
            continue
        seen.add(chosen["chunk_id"])
        selected.append(chosen)
    return selected, sorted(set(repealed))
