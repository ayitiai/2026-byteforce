"""Which jurisdiction a question asks about (the corpus covers Haitian law only).

Three things are kept apart (architecture audit, defect A-1):
  * the answer LANGUAGE ("en français", "an kreyòl") is never a jurisdiction;
  * a NATIONALITY or a foreign person as the subject ("la nationalité
    française", "un Américain") is not a jurisdiction: Haitian law governs
    nationality, foreigners' rights, etc.;
  * the JURISDICTION is foreign when the question names a foreign legal system
    ("le droit français", "lalwa ameriken", "le Code civil français") or places
    the facts in a foreign country ("divorcer en France", "an Frans").

Any Haitian anchor (Haïti, haïtien, Ayiti, ayisyen, droit haïtien) keeps the
question in scope: "un Haïtien qui vit en France", "les droits des Français en
Haïti" or a comparison of Haitian and French law is searched in the corpus,
which abstains on its own when it has no relevant source. A missed foreign
question therefore costs one generation that ends in abstention; a false
refusal denied a legitimate answer.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

_I = re.IGNORECASE

# Answer-language and nationality phrases: removed before any other check.
_LANGUAGE_PHRASE = re.compile(
    r"\b(?:en|an|nan)\s+(?:fran[cç]ais|frans[eè]|franse|cr[ée]ole|kr[eè]y[oò]l|anglais|angl[eè])\b"
    r"|\blang\s+(?:fran[cç]aise|frans[eè]|franse|kr[eè]y[oò]l)\b",
    _I,
)
_NATIONALITY_PHRASE = re.compile(r"\b(?:nationalit[ée]s?|nasyonalite|citoyennet[ée]|sitwayènte)\s+[\w'’-]+", _I)

_FOREIGN_ADJECTIVE = (
    r"(?:fran[cç]ais(?:e|es)?|canadien(?:ne)?s?|qu[ée]b[ée]cois(?:e|es)?|am[ée]ricain(?:e)?s?|[ée]tats-unien(?:ne)?s?|"
    r"belges?|suisses?|dominicain(?:e)?s?|"
    r"frans[eè]|franse|ameriken|kanadyen|dominiken|dominik[eè]n)"
)
_LEGAL_NOUN = (
    r"(?:droits?|lois?|codes?|l[ée]gislations?|justice|tribunal|tribunaux|cours?|constitution|juridictions?|"
    r"jurisprudence|r[ée]glementations?|proc[ée]dure|"
    r"lalwa|lwa|k[oò]d|konstitisyon|tribinal|jistis|dwa)"
)
# Noun, up to two words ("civil", "du travail"), then the adjective.
_GAP = r"(?:\s+[\w'’-]+){0,2}?\s+"
_FOREIGN_LEGAL_SYSTEM = re.compile(rf"\b{_LEGAL_NOUN}{_GAP}{_FOREIGN_ADJECTIVE}\b", _I)

_FOREIGN_COUNTRY = (
    r"(?:france|lafrans|frans|canada|kanada|qu[ée]bec|[ée]tats[- ]unis|usa|etazini|belgique|suisse|"
    r"r[ée]publique\s+dominicaine|dominikani|repiblik\s+dominik[eè]n|saint[- ]domingue|sendomeng|panyòl)"
)
# "en France", "au Canada", "aux États-Unis", "à Saint-Domingue", "an Frans", "nan Dominikani", "Ozetazini".
_FOREIGN_PLACE = re.compile(
    rf"\b(?:en|au|aux|à|dans|an|nan|o)\s+(?:la\s+)?{_FOREIGN_COUNTRY}\b|\bozetazini\b", _I
)
_HAITIAN_ANCHOR = re.compile(r"\b(?:ha[iï]ti|ha[iï]tien(?:ne)?s?|ayiti|ayisyen)\b", _I)


@dataclass(frozen=True)
class JurisdictionSignals:
    foreign_legal_system: bool
    foreign_place: bool
    haitian_anchor: bool

    @property
    def asks_foreign_law(self) -> bool:
        return (self.foreign_legal_system or self.foreign_place) and not self.haitian_anchor


def jurisdiction_signals(question: str) -> JurisdictionSignals:
    text = question.replace("’", "'")
    text = _NATIONALITY_PHRASE.sub(" ", _LANGUAGE_PHRASE.sub(" ", text))
    return JurisdictionSignals(
        foreign_legal_system=bool(_FOREIGN_LEGAL_SYSTEM.search(text)),
        foreign_place=bool(_FOREIGN_PLACE.search(text)),
        haitian_anchor=bool(_HAITIAN_ANCHOR.search(text)),
    )


def asks_foreign_law(question: str) -> bool:
    """True when the question is about another country's law only."""
    return jurisdiction_signals(question).asks_foreign_law
