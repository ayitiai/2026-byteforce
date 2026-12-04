"""Temporal selection of the legal corpus (which version of the law a question needs).

The demo corpus holds:
  * PENAL_RAG: the INITIAL text of the Penal Code decree of 11 March 2020
    (Le Moniteur, Special No. 10, 24 June 2020). It is not applicable law: the
    applicable penal law (Penal Code of 1835 and later statutes) is NOT indexed,
    the revised decree adopted on 24 June 2025 was NOT obtained, and the entry
    into force on 1 January 2027 is reported by secondary sources only.
  * CONSTITUTIONAL_RAG: the 1987 Constitution as published in 1987, without the
    2011 constitutional law (Le Moniteur No. 96, 19 June 2012).

Rules (docs/legal-corpus/PENAL_CODE_LEGAL_LIFECYCLE.md):
  * a question about the penal law applicable now, or at a past date, is never
    answered from the 2020 text: the applicable law is not indexed, so the
    engine abstains and says so;
  * a question about the future code may use the 2020 text, labelled as the
    initial version that the 2025 revision may have changed;
  * nothing becomes applicable when the calendar reaches the scheduled date:
    `activation_authorized` stays False until a human reviewer records the
    verified official text and its transitional provisions.
"""

from __future__ import annotations

import re
from datetime import date

PENAL_LIFECYCLE = {
    "corpus_id": "PENAL_RAG",
    "indexed_version": "Décret du 11 mars 2020 portant Code pénal — texte initial (Le Moniteur, numéro spécial 10, 24 juin 2020)",
    "lifecycle_status": "FUTURE_EFFECTIVE",
    "revised_version": "Décret révisé adopté le 24 juin 2025",
    "revised_version_status": "REVISED_2025_OFFICIAL_TEXT_NOT_OBTAINED",
    "scheduled_effective_date": "2027-01-01",
    "scheduled_effective_date_status": "PROVISIONAL_SECONDARY_SOURCES",
    "applicable_law_indexed": False,  # Code pénal de 1835 et lois postérieures : absents
    "activation_authorized": False,   # set only after a recorded human legal review
}

_FUTURE = re.compile(
    r"(?i)(\bnouveau(?:x)?\s+code|\bcode\s+(?:p[ée]nal\s+)?r[ée]vis[ée]|\bfutur\w*|\bentrera\s+en\s+vigueur|"
    r"\bsera\s+applicable|\bnouvo\s+k[oò]d|\bk[oò]d\s+penal\s+(?:2025|2027)|\bdekr[eè]\s+2025)"
)
_CURRENT = re.compile(
    r"(?i)(\bactuellement\b|\baujourd'hui\b|\bà\s+ce\s+jour\b|\ben\s+vigueur\b|\bapplicable\b|\bactuel(?:le)?s?\b|"
    r"\bkounye\s+a\b|\bjodi\s+a\b|\ban\s+vig[eè]\b)"
)
_YEAR = re.compile(r"\b(?:en|an|depuis|avant|apr[eè]s|in)\s+((?:18|19|20)\d\d)\b", re.IGNORECASE)


def temporal_intent(question: str, today: date | None = None) -> tuple[str, int | None]:
    """Returns ("future" | "past" | "current" | "unspecified", year or None)."""
    today = today or date.today()
    match = _YEAR.search(question)
    year = int(match.group(1)) if match else None
    if _FUTURE.search(question) or (year is not None and year > today.year):
        return "future", year
    if year is not None and year < today.year:
        return "past", year
    if _CURRENT.search(question) or year == today.year:
        return "current", year
    return "unspecified", year


def penal_applicability_refusal(intent: str, year: int | None) -> str | None:
    """Reason to abstain when the question needs penal law that is not indexed."""
    if PENAL_LIFECYCLE["activation_authorized"] or intent not in ("current", "past"):
        return None
    when = f"en {year}" if intent == "past" and year else "actuellement"
    return (
        f"La question porte sur le droit pénal applicable {when}. Ce droit (Code pénal de 1835 et lois pénales "
        "postérieures) n'est pas indexé dans JuriPredict. Le seul texte pénal indexé est le décret de 2020 portant "
        "Code pénal, qui n'est pas en vigueur : il ne peut pas servir à répondre sur le droit applicable."
    )


FUTURE_VERSION_WARNING = {
    "type": "future_law_version",
    "message": (
        "Le texte cité est la version initiale du Code pénal de 2020. Un décret révisé a été adopté le 24 juin 2025, "
        "mais son texte officiel n'a pas été obtenu : les dispositions qui entreront en vigueur peuvent être "
        "différentes. Entrée en vigueur annoncée pour le 1er janvier 2027 (date provisoire, sources secondaires)."
    ),
}
