"""Conservative query normalization and expansion for Haitian legal retrieval.

Expansions are search hints only. They never replace the user's wording and are
never shown as legal conclusions or added to the generation context.
"""

from __future__ import annotations

import re
import unicodedata


_CREOLE_SEARCH_TERMS: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"\bsan\s+manda\b", re.IGNORECASE), "sans mandat écrit motifs de l'arrestation"),
    (re.compile(r"\b(?:lapolis|polis)\b", re.IGNORECASE), "police autorité publique"),
    (re.compile(r"\b(?:arete|arestasyon|arete\s+mwen)\b", re.IGNORECASE), "arrestation détention"),
    (re.compile(r"\bdwa\b", re.IGNORECASE), "droits garanties libertés"),
    (re.compile(r"\b(?:prizon|nan\s+prizon)\b", re.IGNORECASE), "détention emprisonnement"),
    (re.compile(r"\b(?:vòl|vol|vòlè|vole)\b", re.IGNORECASE), "vol soustraction de biens"),
    (re.compile(r"\blajan\b", re.IGNORECASE), "argent biens"),
    (re.compile(r"\bjijman\b", re.IGNORECASE), "jugement procès"),
    (re.compile(r"\bakizasyon\b", re.IGNORECASE), "accusation"),
    (re.compile(r"\b(?:kondane|kondanasyon)\b", re.IGNORECASE), "condamnation peine"),
    (re.compile(r"\b(?:pinisyon|pini)\b", re.IGNORECASE), "peine sanction"),
    (re.compile(r"\b(?:manda|mandat)\b", re.IGNORECASE), "mandat mandat écrit durée du mandat"),
    (re.compile(r"\bkonbyen\s+tan\b", re.IGNORECASE), "quelle durée combien de temps durée"),
    (re.compile(r"\bprezidan\b", re.IGNORECASE), "président chef de l'État"),
    (re.compile(r"\b(?:eli|eleksyon)\b", re.IGNORECASE), "élu élection élections"),
    (re.compile(r"\bchwazi\b", re.IGNORECASE), "choisir désigner nommer"),
    (re.compile(r"\bpoukisa\b", re.IGNORECASE), "motifs raison"),
    (re.compile(r"\b(?:ki\s+sa\s+mwen\s+ka\s+f[eè]|kisa\s+mwen\s+ka\s+f[eè])\b", re.IGNORECASE), "recours démarches"),
)

_CLAUSE_START = (
    r"(?:et\s+)?(?:quels?|quelles?|quel|quelle|comment|pourquoi|qui|que|"
    r"ki|kisa|eske|èske|ki\s+sa|kisa\s+ki)\b"
)
_CLAUSE_SPLIT = re.compile(
    rf"\s*(?:[;\n]+|,\s*(?={_CLAUSE_START})|\s+(?:epi|anplis|et|ak)\s+(?={_CLAUSE_START}))\s*",
    re.IGNORECASE,
)


def normalize_query(text: str) -> str:
    """Normalize Unicode and spacing without deleting or rewriting any words."""
    normalized = unicodedata.normalize("NFC", text)
    normalized = re.sub(r"[\u00a0\u2007\u202f\t\r\n]+", " ", normalized)
    return re.sub(r"\s{2,}", " ", normalized).strip()


def split_subquestions(text: str, *, limit: int = 4) -> list[str]:
    """Split explicit discourse clauses, retaining the complete question elsewhere."""
    normalized = normalize_query(text)
    parts = [normalize_query(part) for part in _CLAUSE_SPLIT.split(normalized)]
    parts = [part for part in parts if len(part.split()) >= 3]
    if len(parts) <= 1:
        return []
    return parts[:limit]


def creole_search_terms(text: str) -> list[str]:
    """Return conservative French retrieval terms matched in Creole/code-switched text."""
    terms: list[str] = []
    for pattern, expansion in _CREOLE_SEARCH_TERMS:
        if pattern.search(text):
            terms.extend(expansion.split())
    return list(dict.fromkeys(terms))


def build_query_variants(
    original: str,
    translated: str | None = None,
    *,
    language: str = "fr",
    document_hint: str = "",
    max_variants: int = 8,
) -> list[str]:
    """Keep original and translated queries, then add capped facet/term variants."""
    original = normalize_query(original)
    translated = normalize_query(translated or "")
    hint = normalize_query(document_hint)
    variants: list[str] = []

    def add(value: str) -> None:
        value = normalize_query(value)
        if hint and value:
            value = normalize_query(f"{value} {hint}")
        key = value.casefold()
        if value and all(existing.casefold() != key for existing in variants) and len(variants) < max_variants:
            variants.append(value)

    add(original)
    if translated:
        add(translated)

    # Apply the small lexicon even when callers marked the input French: this
    # also catches code-switched French/Creole questions.
    expanded_terms = creole_search_terms(original)
    if expanded_terms:
        add(f"{translated or original} {' '.join(expanded_terms)}")

    # Add only explicit facets. The complete original remains available for context.
    facets = split_subquestions(original)
    if translated and not facets:
        facets = split_subquestions(translated)
    for facet in facets:
        add(facet)
        facet_terms = creole_search_terms(facet)
        if facet_terms:
            add(f"{facet} {' '.join(facet_terms)}")
    return variants or [original]



# ---------------------------------------------------------------------------
# Deterministic Creole -> French legal gloss (search terms only).
#
# The local model cannot translate Haitian Creole reliably: measured on the
# retrieval gold set (docs/rag-quality/), "Eske lapolis gen dwa arete mwen san
# manda?" became "Combien d'adresses ont-elles reçues de ma demande?". The gloss
# maps known Creole words to French legal terms, tolerant of missing accents and
# short forms. It never rewrites the question: the original wording is always
# searched too, and nothing here reaches the model's context.
# ---------------------------------------------------------------------------

_GLOSS_PHRASES: tuple[tuple[str, str], ...] = (
    ("san manda", "sans mandat écrit"),
    ("devan jij", "comparaître devant un juge"),
    ("premye minis", "premier ministre"),
    ("konbyen tan", "durée délai"),
    ("kod penal", "code pénal"),
    ("di li poukisa", "motifs de l'arrestation"),
    ("ki laj", "âge ans"),
    ("pran lajan", "soustraction vol argent"),
)
_GLOSS_WORDS: dict[str, str] = {
    "lapolis": "police", "polis": "police", "police": "police",
    "arete": "arrestation arrêté détenu", "arestasyon": "arrestation", "arrete": "arrestation arrêté",
    "manda": "mandat", "dwa": "droits", "prizon": "prison détention", "kenbe": "détention maintenu",
    "jijman": "jugement juge", "jij": "juge", "anvan": "avant", "lalwa": "loi", "lwa": "loi",
    "vol": "vol", "vole": "vol", "volè": "vol voleur", "krim": "crime", "pini": "puni peine",
    "pinisyon": "peine sanction", "defini": "défini", "laj": "âge", "prezidan": "président",
    "repiblik": "république", "chwazi": "choisit", "kapital": "capitale", "vil": "ville",
    "pouvwa": "pouvoirs", "leta": "État", "konstitisyon": "constitution", "twa": "trois",
    "poukisa": "motifs", "moun": "personne", "avoka": "avocat", "temwen": "témoin",
    "ilegal": "illégale arbitraire", "konsekans": "conséquences", "akizasyon": "accusation",
    "kondanasyon": "condamnation", "kondane": "condamné", "lajan": "argent", "eli": "élu",
    "eleksyon": "élection", "dire": "durée", "dwe": "doit", "devan": "devant",
    "ayiti": "Haïti", "deklarasyon": "déclaration", "libète": "liberté", "libete": "liberté", "jistis": "justice",
}
_GLOSS_KEYS = {key.replace("è", "e") for key in _GLOSS_WORDS}


def _fold(text: str) -> str:
    """Lowercase, strip accents and apostrophes ("Èske", "m'", "vòl" -> "eske", "m", "vol")."""
    decomposed = unicodedata.normalize("NFD", text.casefold())
    stripped = "".join(c for c in decomposed if unicodedata.category(c) != "Mn")
    return re.sub(r"[^\w\s-]", " ", stripped)


def creole_gloss(text: str) -> str:
    """French legal search terms for the known Creole words of a question ("" if none)."""
    folded = f" {_fold(text)} "
    terms: list[str] = []
    for phrase, gloss in _GLOSS_PHRASES:
        if f" {phrase} " in folded:
            terms.extend(gloss.split())
            folded = folded.replace(f" {phrase} ", " ")
    folded_words = {k.replace("è", "e"): v for k, v in _GLOSS_WORDS.items()}
    for word in folded.split():
        if word in folded_words:
            terms.extend(folded_words[word].split())
    return " ".join(dict.fromkeys(terms))


def creole_word_count(text: str) -> int:
    """How many known Creole legal words a question contains (code-switch detection)."""
    folded = _fold(text)
    return sum(1 for word in folded.split() if word in _GLOSS_KEYS and word not in {"police", "vol"})


def translation_is_consistent(translation: str | None, gloss: str) -> bool:
    """A model translation is kept for search only if it shares a legal term with the gloss."""
    if not translation or not gloss:
        return False
    content = {w for w in _fold(gloss).split() if len(w) >= 5}
    return bool(content & set(_fold(translation).split()))


class SearchPlan:
    """Queries searched for one question, their fusion weights and the facet queries."""

    def __init__(self) -> None:
        self.queries: list[str] = []
        self.weights: list[float] = []
        self.facet_indexes: list[int] = []

    def add(self, query: str, weight: float, *, facet: bool = False) -> None:
        query = normalize_query(query)
        if not query or any(q.casefold() == query.casefold() for q in self.queries) or len(self.queries) >= 8:
            return
        if facet:
            self.facet_indexes.append(len(self.queries))
        self.queries.append(query)
        self.weights.append(weight)


def plan_search(question: str, translated: str | None = None, *, language: str = "fr", document_hint: str = "") -> SearchPlan:
    """Builds the search queries for a question.

    - French: the question, plus a gloss when it contains Creole words (code-switch).
    - Creole: the gloss (anchor), the original wording, and the model translation
      only when it agrees with the gloss.
    - Every explicit sub-question becomes a facet query whose best passage is
      guaranteed a place in the results (multi-article questions).
    """
    plan = SearchPlan()
    hint = f" {normalize_query(document_hint)}" if document_hint else ""
    gloss = creole_gloss(question)
    if language == "ht" or creole_word_count(question) >= 2:
        if gloss:
            plan.add(f"{gloss}{hint}", 1.0)
        plan.add(f"{question}{hint}", 0.6)
        if translated and translation_is_consistent(translated, gloss):
            plan.add(f"{translated}{hint}", 0.5)
    else:
        plan.add(f"{translated or question}{hint}", 1.0)
        if translated and translated.casefold() != question.casefold():
            plan.add(question, 0.6)
    for facet in split_subquestions(question):
        facet_gloss = creole_gloss(facet) if (language == "ht" or creole_word_count(facet) >= 2) else ""
        plan.add(facet_gloss or facet, 0.75, facet=True)
    return plan
