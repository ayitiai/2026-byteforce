"""Temporal selection of the legal corpus (which version of the law a question needs).

The demo corpus holds:
  * PENAL_RAG: the INITIAL text of the Penal Code decree of 11 March 2020
    (Le Moniteur, Special No. 10, 24 June 2020). It is not applicable law: the
    applicable penal law (Penal Code of 1835 and later statutes) is NOT indexed,
    the revised decree adopted on 24 June 2025 was NOT obtained, and the entry
    into force on 1 January 2027 is reported by secondary sources only.
  * CONSTITUTIONAL_RAG: the 1987 Constitution as published in 1987, without the
    2011 constitutional law (Le Moniteur No. 96, 19 June 2012).

Question types (docs/legal-corpus/TEMPORAL_GUARDRAIL_Q012_Q014_FIX.md):
  1. "document": what the original 2020 document says -> answered as a
     historical/future document, with the "not in force" framing;
  2. "past": which law applied at a past date -> abstain (not indexed);
  3. "current": which law applies now or at a date of the current year -> abstain;
  4. "future": what the new code will contain -> answered from the 2020 text with
     the "revised version not obtained" warning;
  5. official status of the revised code (official text, Le Moniteur number,
     official entry-into-force date) -> abstain: none of these was obtained.
Nothing becomes applicable when the calendar reaches the scheduled date:
`activation_authorized` stays False until a human reviewer records the verified
official text and its transitional provisions.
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
    r"\bsera\s+applicable|\bnouvo\s+k[oò]d|\bk[oò]d\s+penal\s+(?:2025|2027)|\bdekr[eè]\s+2025|"
    r"\bap\s+antre\b|\bpral\s+antre\b|\bdwe\s+antre\b)"
)
# The law that governs a situation now (or at a date given separately).
_CURRENT = re.compile(
    r"(?i)(\bactuellement\b|\baujourd'hui\b|\bà\s+ce\s+jour\b|\ben\s+vigueur\b|\bapplicable\b|\bactuel(?:le)?s?\b|"
    r"\b(?:doit|doivent|devrait|faut-il)\s+(?:[êe]tre\s+)?appliqu|\bs['’]appliqu(?:e|ent)\b|\bappliquer\b|"
    r"\bappliqu[ée]e?s?\s+(?:à|a)\s+(?:une|un|la|le|cette|ce)\b|\bsituation\s+datant\b|"
    r"\bkounye\s+a\b|\bjodi\s+a\b|\ban\s+vig[eè]\b|\bki\s+aplike\b|\baplike\s+(?:kounye|jodi)\b)"
)
# The law that governed a situation in the past, even without a year.
_PAST_APPLICATION = re.compile(
    r"(?i)(\bs['’]appliquai(?:t|ent)\b|\b[ée]tai(?:t|ent)\s+(?:applicable|en\s+vigueur)\b|\bappliqu[ée]e?\s+(?:avant|jusqu)|"
    r"\bte\s+aplike\b|\bte\s+an\s+vig[eè]\b)"
)
_MONTHS = (
    r"janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre|"
    r"janvye|fevriye|mas|me|jen|jiy[eè]|out|septanm|okt[oò]b|novanm|desanm"
)
# "en 2024", "avant 2020", "novembre 2026", "le 15 mars 2024", "15/03/2024".
_DATE = re.compile(
    r"(?i)(?:\b(?:en|an|depuis|avant|apr[eè]s|in|nan)\s+(?P<y1>(?:18|19|20)\d\d)\b"
    r"|\b(?:(?P<d>\d{1,2})(?:er)?\s+)?(?P<m>" + _MONTHS + r")\s+(?P<y2>(?:18|19|20)\d\d)\b"
    r"|\b\d{1,2}[/.-]\d{1,2}[/.-](?P<y3>(?:18|19|20)\d\d)\b)"
)
# Questions about the original 2020 document itself (its contents), not about
# the law that applies: answered as a document explanation, with warnings.
_DOCUMENT_2020 = re.compile(
    r"(?i)(\b(?:d[ée]cret|texte|document(?:\s+p[ée]nal)?|code\s+p[ée]nal|moniteur)\s+(?:du\s+\w+\s+\w+\s+)?(?:de\s+|du\s+)?2020\b|"
    r"\bdokiman\b.{0,25}\b2020\b|\bt[eè]ks\s+2020\b|\bk[oò]d\s+penal\s+2020\b|\bdekr[eè]\s+2020\b|"
    r"\bd[ée]cret\s+du\s+11\s+mars\s+2020\b)"
)
# The official status of the revised code: official text, publication in Le
# Moniteur, official entry-into-force date. None of these documents was obtained.
_OFFICIAL_STATUS = re.compile(
    r"(?i)(\btexte\s+(?:officiel|int[ée]gral)|\bt[eè]ks\s+ofisy[eè]l|\bnum[ée]ro\b.{0,40}\bmonit(?:eur|[eè])\b|"
    r"\bnimewo\b.{0,40}\bmonit(?:eur|[eè])\b|\bmonit(?:eur|[eè])\b.{0,40}\bnimewo\b|"
    r"\bpubli[ée]e?\b.{0,40}\bmonit(?:eur|[eè])\b|\bpibliye\b.{0,40}\bmonit(?:eur|[eè])\b|"
    r"\bmonit(?:eur|[eè])\b.{0,40}\b(?:pibliye|publi[ée]e?)\b|"
    r"\bdate\b.{0,40}\b(?:entr[ée]e|vigueur|application)\b|\bdat\b.{0,40}\b(?:antre|vig[eè]|aplikasyon)\b|"
    r"\bdat\s+ofisy[eè]l\b|\bquand\b.{0,40}\b(?:entr\w*|vigueur|appliqu\w*)\b|"
    r"\bkil[eè]\b.{0,40}\b(?:antre|aplike|aplikasyon|vig[eè])\b)"
)


def reference_date(question: str) -> tuple[int | None, str | None]:
    """Year and wording of the date the question refers to ("novembre 2026"), if any."""
    match = _DATE.search(question)
    if not match:
        return None, None
    year = int(match.group("y1") or match.group("y2") or match.group("y3"))
    if match.group("m"):
        day = f"{match.group('d')} " if match.group("d") else ""
        return year, f"{day}{match.group('m').lower()} {year}"
    if match.group("y3"):
        return year, match.group(0)
    return year, str(year)


def temporal_intent(question: str, today: date | None = None) -> tuple[str, int | None]:
    """Returns ("document" | "future" | "past" | "current" | "unspecified", year or None)."""
    today = today or date.today()
    year, _ = reference_date(question)
    if _DOCUMENT_2020.search(question) and not _OFFICIAL_STATUS.search(question) \
            and not _CURRENT.search(question) and not _PAST_APPLICATION.search(question):
        return "document", year
    if _FUTURE.search(question) or (year is not None and year > today.year):
        return "future", year
    if (year is not None and year < today.year) or _PAST_APPLICATION.search(question):
        return "past", year
    if _CURRENT.search(question) or year == today.year:
        return "current", year
    return "unspecified", year


def penal_applicability_refusal(intent: str, year: int | None, question: str = "") -> str | None:
    """Reason to abstain when the question needs penal law or documents that are not indexed."""
    if PENAL_LIFECYCLE["activation_authorized"]:
        return None
    if intent in ("current", "past"):
        _, label = reference_date(question)
        when = f"en {label}" if label else ("à la date indiquée" if intent == "past" else "actuellement")
        return (
            f"La question porte sur le droit pénal applicable {when}. Ce droit (Code pénal de 1835 et lois pénales "
            "postérieures) n'est pas indexé dans JuriPredict. Le seul texte pénal indexé est le décret de 2020 portant "
            "Code pénal, qui n'est pas en vigueur : il ne peut pas être présenté comme le droit applicable à cette date."
        )
    if intent == "future" and _OFFICIAL_STATUS.search(question):
        return (
            "La question porte sur le statut officiel du nouveau Code pénal (texte officiel, publication au Moniteur ou "
            "date d'entrée en vigueur). Ces documents n'ont pas été obtenus : le texte du décret révisé adopté le 24 juin "
            "2025, sa référence au Moniteur et l'acte fixant son entrée en vigueur manquent. Le 1er janvier 2027 n'est "
            "annoncé que par des sources secondaires ; JuriPredict ne peut ni le confirmer ni citer un numéro du Moniteur."
        )
    return None


FUTURE_VERSION_WARNING = {
    "type": "future_law_version",
    "message": (
        "Le texte cité est la version initiale du Code pénal de 2020. Un décret révisé a été adopté le 24 juin 2025, "
        "mais son texte officiel n'a pas été obtenu : les dispositions qui entreront en vigueur peuvent être "
        "différentes. Entrée en vigueur annoncée pour le 1er janvier 2027 (date provisoire, sources secondaires)."
    ),
}
