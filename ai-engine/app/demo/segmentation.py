"""Demo segmentation: article passages without silent repair.

Unlike ``chunk_reviewed_act`` (which fails closed), the demo segmenter keeps
ambiguous passages but labels them: a header that cannot be parsed, or a
duplicated article number, yields a passage whose article is "unresolved" and
whose label quotes the raw header. No article number is invented.
"""

import re
from collections import Counter
from dataclasses import dataclass, field

from app.chunking.legal_chunker import (
    CHUNKER_VERSION,
    _STRUCTURE,
    find_article_markers,
    find_unparsed_header_lines,
)
from app.document_processing.normalization import NORMALIZER_VERSION, normalize_legal_text, normalize_lines

UNRESOLVED_LABEL = "Article non identifié"


@dataclass
class DemoPassage:
    article_number: str | None
    article_number_status: str  # parsed | repaired | unresolved
    article_label: str
    header_raw: str | None
    page_start: int
    page_end: int
    structure_context: list[str]
    text_original: str
    text_normalized: str
    chunker_version: str = CHUNKER_VERSION
    normalizer_version: str = NORMALIZER_VERSION
    notes: list[str] = field(default_factory=list)


def segment_by_page(pages: list[tuple[int, str]]) -> list[DemoPassage]:
    """One passage per page, without article attribution.

    Used when the reading order separates article headers from their text
    (multi-column OCR): headers found on the page are listed in the label as
    page content, never attached to a specific paragraph.
    """
    passages: list[DemoPassage] = []
    for page_number, text in pages:
        lines = normalize_lines(text)
        normalized = normalize_legal_text("\n".join(lines))
        if not normalized:
            continue
        numbers = [m.article_number for m in find_article_markers(lines)]
        listed = f" — en-têtes présents : articles {numbers[0]} à {numbers[-1]}" if len(numbers) > 1 else (
            f" — en-tête présent : article {numbers[0]}" if numbers else "")
        passages.append(DemoPassage(
            article_number=None,
            article_number_status="unresolved",
            article_label=f"Page PDF {page_number}{listed} (attribution par article non établie)",
            header_raw=None,
            page_start=page_number,
            page_end=page_number,
            structure_context=[line for line in lines if _STRUCTURE.match(line)][-4:],
            text_original=text.strip(),
            text_normalized=normalized,
            notes=["page_level_passage", "article_attribution_not_established"],
        ))
    return passages


# OCR noise in front of an article header ("• Article 231:", ", Article 45:",
# "“- Article 96:", "» Article 44:"): 1 to 3 punctuation marks, including
# typographic quotes, that are not part of the text.
_HEADER_NOISE = re.compile(r"^(?P<indent>\s*)[,;:.·•*'\"`\-–—°?«»“”‘’„]{1,3}\s*(?=Article\b)")


def strip_header_noise(text: str) -> str:
    """Removes stray OCR punctuation before "Article" at the start of a line (text unchanged otherwise)."""
    return "\n".join(_HEADER_NOISE.sub(r"\g<indent>", line) for line in text.split("\n"))


def apply_header_corrections(passages: list["DemoPassage"], corrections: list[dict]) -> list["DemoPassage"]:
    """Gives a number to unresolved headers checked by a person against the page image.

    Each correction names the page, the header as extracted and the article
    number read on the image. A matched passage becomes "repaired" and keeps the
    raw header and the evidence in its notes. Unmatched corrections raise, so a
    re-extraction never silently applies a correction to another passage.
    """
    used: set[int] = set()
    for passage in passages:
        if passage.article_number is not None or passage.header_raw is None:
            continue
        for index, correction in enumerate(corrections):
            if index in used or passage.page_start != correction["page"]:
                continue
            if passage.header_raw.strip().startswith(correction["header_raw"]):
                used.add(index)
                passage.article_number = correction["article_number"]
                passage.article_number_status = "repaired"
                passage.article_label = f"Article {correction['article_number']}"
                passage.notes = [*passage.notes, "article_number_from_image_checked_correction",
                                 f"evidence: {correction['evidence']}"]
                break
    unused = [c for i, c in enumerate(corrections) if i not in used]
    if unused:
        raise ValueError(f"header corrections not matched: {unused}")
    numbers = Counter(p.article_number for p in passages if p.article_number)
    duplicated = sorted(n for n, c in numbers.items() if c > 1)
    if duplicated:
        raise ValueError(f"header corrections create duplicate article numbers: {duplicated}")
    return passages


def segment_pages(pages: list[tuple[int, str]], *, strip_noise: bool = False) -> list[DemoPassage]:
    """Segment (page_number, text) pairs into labelled article passages."""
    raw_lines: list[str] = []
    line_pages: list[int] = []
    for page_number, text in pages:
        if strip_noise:
            text = strip_header_noise(text)
        page_lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
        raw_lines.extend(page_lines)
        line_pages.extend([page_number] * len(page_lines))
    lines = normalize_lines("\n".join(raw_lines))
    markers = find_article_markers(lines)
    unparsed = find_unparsed_header_lines(lines, markers)
    counts = Counter(marker.article_number for marker in markers)
    seen: set[str] = set()

    boundaries: list[tuple[int, str | None, str, str]] = []  # (line, number, status, raw header)
    for marker in markers:
        number = marker.article_number
        if counts[number] > 1 and number in seen:
            boundaries.append((marker.line_index, None, "unresolved", lines[marker.line_index][:40]))
            continue
        seen.add(number)
        boundaries.append((marker.line_index, number, "repaired" if marker.repaired else "parsed", marker.header_raw))
    for index in unparsed:
        boundaries.append((index, None, "unresolved", lines[index][:40]))
    boundaries.sort()
    if not boundaries or boundaries[0][0] > 0:
        boundaries.insert(0, (0, None, "unresolved", None))

    headings = [(i, line) for i, line in enumerate(lines) if _STRUCTURE.match(line)]
    passages: list[DemoPassage] = []
    for position, (start, number, status, header) in enumerate(boundaries):
        end = boundaries[position + 1][0] if position + 1 < len(boundaries) else len(lines)
        normalized = normalize_legal_text("\n".join(lines[start:end]))
        if not normalized:
            continue
        pages_used = [line_pages[i] for i in range(start, end) if lines[i]]
        if number is None and header is None:
            label = "Texte précédant le premier article (préambule, titres)"
            notes = ["outside_numbered_articles"]
        elif number is None:
            label = f"{UNRESOLVED_LABEL} (en-tête extrait : « {header.strip()} »)"
            notes = ["article_number_unresolved"]
        else:
            label = f"Article {number}"
            notes = ["article_number_repaired_from_degraded_text"] if status == "repaired" else []
        passages.append(DemoPassage(
            article_number=number,
            article_number_status=status,
            article_label=label,
            header_raw=header,
            page_start=min(pages_used),
            page_end=max(pages_used),
            structure_context=[value for i, value in headings if i < start][-4:],
            text_original="\n".join(raw_lines[start:end]).strip(),
            text_normalized=normalized,
            notes=notes,
        ))
    return passages
