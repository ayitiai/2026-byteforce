"""Deterministic, line-preserving normalization of extracted legal text (RAG-1).

The normalizer only repairs layout and encoding artefacts. It never changes
letters or digits, never joins or splits lines and never "corrects" OCR
errors: a misrecognised word such as "Baiti" stays as extracted. The original
extracted text remains the provenance reference; normalized text is a derived
artefact identified by ``NORMALIZER_VERSION``.
"""

import re
import unicodedata

NORMALIZER_VERSION = "legal-text-normalize-v1"

_SPACE_LIKE = str.maketrans({" ": " ", " ": " ", " ": " ", "\t": " ", "\f": " ", "\v": " "})
_INVISIBLE = dict.fromkeys(map(ord, "­​‌‍⁠﻿"))
_SPACE_RUN = re.compile(r" {2,}")
_BLANK_RUN = re.compile(r"\n{3,}")


def normalize_line(line: str) -> str:
    """Normalize one line: NFC, visible spaces, invisible characters, space runs, trim."""
    text = unicodedata.normalize("NFC", line).translate(_SPACE_LIKE).translate(_INVISIBLE)
    return _SPACE_RUN.sub(" ", text).strip()


def normalize_lines(text: str) -> list[str]:
    """Return normalized lines; the result has exactly as many lines as the input."""
    return [normalize_line(line) for line in text.replace("\r\n", "\n").replace("\r", "\n").split("\n")]


def normalize_legal_text(text: str) -> str:
    """Normalize a text block and collapse runs of blank lines to a single blank line."""
    return _BLANK_RUN.sub("\n\n", "\n".join(normalize_lines(text))).strip()
