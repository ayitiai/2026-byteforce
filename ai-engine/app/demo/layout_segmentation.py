"""Layout-aware article segmentation for two-column OCR pages (demo).

The penal code pages put "Article N.-" headers in a narrow left column and the
article text in a right column; Tesseract's reading order lists all headers
before the text, so reading order cannot associate them. This segmenter uses
word geometry instead: each text line is attached to the last header whose top
edge is at or above the line. Attributions are labelled "layout_inferred":
they come from page geometry, not from human review. Duplicate or unparseable
headers yield unresolved passages; no article number is invented.
"""

from collections import Counter, defaultdict
import re

from app.chunking.legal_chunker import _HEADER_LIKE, _STRUCTURE, find_article_markers
from app.demo.segmentation import UNRESOLVED_LABEL, DemoPassage
from app.document_processing.normalization import normalize_legal_text, normalize_line

HEADER_COLUMN_MAX_LEFT = 0.30  # fraction of page width
RUNNING_HEADER_MAX_TOP = 0.07  # fraction of page height ("LE MONITEUR", page number)
_RUNNING = re.compile(r"(?i)moniteur|^\d{1,3}$")


def _page_lines(page: dict) -> list[dict]:
    groups: dict[tuple, list] = defaultdict(list)
    for text, left, top, width, height, _conf, block, par, line in page["words"]:
        groups[(block, par, line)].append((left, top, width, height, text))
    lines = []
    for words in groups.values():
        words.sort()
        lines.append({
            "left": min(w[0] for w in words),
            "top": min(w[1] for w in words),
            "bottom": max(w[1] + w[3] for w in words),
            "text": normalize_line(" ".join(w[4] for w in words)),
        })
    lines.sort(key=lambda item: (item["top"], item["left"]))
    return lines


MAX_FORWARD_JUMP = 30
MAX_BACKWARD_STEP = 5


def _main_number(number: str) -> int | None:
    match = re.match(r"\d+", number)
    return int(match.group()) if match else None


def _reject_out_of_sequence(articles: list[dict]) -> None:
    """Articles follow each other: a number far outside the running sequence is
    an OCR misreading (e.g. "7852" among articles 780-790). It is not cited."""
    previous = None
    for article in articles:
        main = _main_number(article["number"]) if article["number"] else None
        if main is None:
            continue
        if previous is not None and not (previous - MAX_BACKWARD_STEP <= main <= previous + MAX_FORWARD_JUMP):
            article["number"] = None
            continue
        previous = main


def segment_two_column_pages(pages: list[dict]) -> list[DemoPassage]:
    """``pages`` are OCR records with ``pdf_page``, ``page_width``, ``page_height`` and ``words``."""
    # (number | None, status, header_raw, page, top) and their text lines
    articles: list[dict] = []
    current: dict | None = None
    structure: list[str] = []
    for page in sorted(pages, key=lambda p: p["pdf_page"]):
        width, height = page["page_width"], page["page_height"]
        headers: list[dict] = []
        body: list[dict] = []
        for line in _page_lines(page):
            if not line["text"]:
                continue
            if line["top"] < RUNNING_HEADER_MAX_TOP * height and _RUNNING.search(line["text"]):
                continue
            is_left = line["left"] < HEADER_COLUMN_MAX_LEFT * width
            markers = find_article_markers([line["text"]]) if is_left else []
            if markers and len(line["text"]) <= len(markers[0].header_raw) + 4:
                headers.append({**line, "marker": markers[0]})
            elif is_left and _HEADER_LIKE.match(line["text"]) and len(line["text"]) < 20:
                headers.append({**line, "marker": None})
            elif _STRUCTURE.match(line["text"]):
                structure = (structure + [line["text"]])[-4:]
            else:
                body.append(line)
        new_articles = []
        for header in headers:
            marker = header["marker"]
            new_articles.append({
                "number": marker.article_number if marker else None,
                "repaired": bool(marker and marker.repaired),
                "header_raw": marker.header_raw if marker else header["text"],
                "top": header["top"],
                "page": page["pdf_page"],
                "lines": [],
                "pages": {page["pdf_page"]},
                "structure": list(structure),
            })
        for line in body:
            owner = None
            for article in new_articles:
                if article["top"] <= line["top"] + (line["bottom"] - line["top"]) * 0.5:
                    owner = article
            target = owner or current
            if target is None:
                continue  # text before the first article of the document
            target["lines"].append(line["text"])
            target["pages"].add(page["pdf_page"])
        articles.extend(new_articles)
        if new_articles:
            current = new_articles[-1]

    _reject_out_of_sequence(articles)
    counts = Counter(a["number"] for a in articles if a["number"])
    seen: set[str] = set()
    passages: list[DemoPassage] = []
    for article in articles:
        text = normalize_legal_text("\n".join(article["lines"]))
        number = article["number"]
        if number and counts[number] > 1 and number in seen:
            number = None
        if number:
            seen.add(number)
        if not text:
            continue
        if number:
            label = f"Article {number}"
            notes = ["article_text_attributed_by_page_layout"]
            if article["repaired"]:
                notes.append("article_number_repaired_from_degraded_text")
        else:
            label = f"{UNRESOLVED_LABEL} (en-tête extrait : « {article['header_raw'][:30]} »)"
            notes = ["article_number_unresolved"]
        passages.append(DemoPassage(
            article_number=number,
            article_number_status="layout_inferred" if number else "unresolved",
            article_label=label,
            header_raw=article["header_raw"],
            page_start=min(article["pages"]),
            page_end=max(article["pages"]),
            structure_context=article["structure"],
            text_original="\n".join(article["lines"]),
            text_normalized=text,
            notes=notes,
        ))
    return passages
