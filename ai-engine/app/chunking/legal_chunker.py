from collections import Counter
from dataclasses import dataclass
from hashlib import sha256
import re
from app.document_processing.models import IndexStatus, IngestionRecord, IngestionStatus
from app.document_processing.normalization import NORMALIZER_VERSION, normalize_legal_text, normalize_lines

CHUNKER_VERSION = "legal-article-regex-v2"

# Article keyword, tolerant of the degraded text layers observed in the corpus
# ("Art icle", "Art:! cle", "Art:lcle", "Art.i cle", "Art-icle") and of "Art.".
_KEYWORD = r"(?i:A ?r ?t(?: ?[.:!-]? ?[il!]? ?c ?l ?e\b|\.))"
# Characters a degraded text layer substitutes for the digit 1 (repaired,
# flagged). Matched case-sensitively: only "l", "I", "J", "]", "|" and "!".
_ONE_LIKE = "lIJ]|!"
_DIGIT = rf"[0-9{re.escape(_ONE_LIKE)}]"
_PREMIER = r"(?i:p ?r? ?e? ?m ?i ?e ?r|1 ?er)"
_NUMBER = (
    rf"(?P<main>{_PREMIER}|{_DIGIT}(?: ?{_DIGIT}){{0,3}})"
    rf"(?P<sub>(?: ?\.?[-–] ?{_DIGIT}{{1,2}})*)"
    r"(?P<suffix> ?(?i:bis|ter|quater))?"
)
# A header is the keyword, a number, then a separator or the end of the line.
# Requiring the separator keeps cross-references ("Article 5 de la loi") out.
# A dash is a separator only before a space, the end of the line or a capital
# letter. Otherwise ("35-3"", "264-?", "289-b") it continues a sub-article
# number that could not be parsed, so the line is left for human review
# instead of being truncated to its main number.
_HEADER = re.compile(rf"^{_KEYWORD} ?(?P<number>{_NUMBER})(?= ?(?:[.:;—–]|-(?= |$|[A-ZÀ-Ý])|$))")
# Lines that start like an article header but whose number could not be parsed
# safely: a separator within a few characters, or a short token followed by a
# capitalised word ("Article 68 Le Mandat", "Article 289-b Dans").
_HEADER_LIKE = re.compile(
    rf"^{_KEYWORD}.{{0,12}}[:;]|^{_KEYWORD} ?\S{{0,8}} ?\.-|^{_KEYWORD} ?\S{{1,6}}(?: \S{{1,3}})? [A-ZÀ-Ý]"
)
_STRUCTURE = re.compile(r"(?i)^((?:LIVRE|TITRE|CHAPITRE|SECTION)\s+\S.*)$")


@dataclass(frozen=True)
class ActSegment:
    act_id: str
    title: str
    pdf_page_start: int
    pdf_page_end: int


@dataclass(frozen=True)
class ArticleMarker:
    line_index: int
    article_number: str
    header_raw: str
    repaired: bool


def _canonical_number(match: re.Match) -> tuple[str, bool]:
    main = re.sub(r"\s+", "", match.group("main").lower())
    sub = re.sub(r"[\s.]+", "", match.group("sub")).replace("–", "-")
    suffix = (match.group("suffix") or "").strip().lower()
    spaced = any(" " in match.group(name) for name in ("main", "sub") if match.group(name))
    raw_main = re.sub(r"\s+", "", match.group("main"))
    one_like = f"[{re.escape(_ONE_LIKE)}]"
    if main.endswith("mier") or main == "1er":
        # "Article premier-l" (sub-article 1 read as "l"): the sub is repaired too.
        repaired = main not in {"premier", "1er"} or spaced or re.search(one_like, sub) is not None
        main = "1"
        sub = re.sub(one_like, "1", sub)
    else:
        repaired = spaced or re.search(one_like, raw_main + sub) is not None
        main = re.sub(one_like, "1", raw_main)
        sub = re.sub(one_like, "1", sub)
    return f"{main}{sub}{suffix}", repaired


def find_article_markers(normalized_lines: list[str]) -> list[ArticleMarker]:
    """Return article headers found at the start of normalized lines."""
    markers: list[ArticleMarker] = []
    for index, line in enumerate(normalized_lines):
        match = _HEADER.match(line)
        if match is None:
            continue
        number, repaired = _canonical_number(match)
        if not any(char.isdigit() for char in number):
            continue
        keyword = line[:match.start("number")].strip().lower()
        repaired = repaired or keyword not in {"article", "art."}
        markers.append(ArticleMarker(index, number, line[:match.end()], repaired))
    return markers


def find_unparsed_header_lines(normalized_lines: list[str], markers: list[ArticleMarker]) -> list[int]:
    """Indexes of lines that look like article headers but could not be parsed safely."""
    marker_lines = {marker.line_index for marker in markers}
    return [i for i, line in enumerate(normalized_lines) if i not in marker_lines and _HEADER_LIKE.match(line)]


def analyze_article_markers(text: str, *, expected_main_range: tuple[int, int] | None = None) -> dict:
    """Report article-segmentation quality for human review; never modifies text."""
    lines = normalize_lines(text)
    markers = find_article_markers(lines)
    marker_lines = {marker.line_index for marker in markers}
    counts = Counter(marker.article_number for marker in markers)
    report = {
        "chunker_version": CHUNKER_VERSION,
        "normalizer_version": NORMALIZER_VERSION,
        "marker_count": len(markers),
        "unique_article_count": len(counts),
        "duplicate_article_numbers": {number: count for number, count in sorted(counts.items()) if count > 1},
        "repaired_headers": [(marker.header_raw, marker.article_number) for marker in markers if marker.repaired],
        "unrecognized_header_lines": [
            line for index, line in enumerate(lines)
            if index not in marker_lines and _HEADER_LIKE.match(line)
        ],
    }
    if expected_main_range is not None:
        low, high = expected_main_range
        found = {int(m.group()) for number in counts if (m := re.match(r"\d+", number))}
        report["missing_main_numbers"] = sorted(set(range(low, high + 1)) - found)
    return report


def chunk_reviewed_act(record: IngestionRecord, act: ActSegment) -> list[dict]:
    """Create page-bounded article chunks only from a reviewed, explicitly segmented act.

    Fails closed when article identity is ambiguous: duplicate article numbers
    or header-like lines that cannot be parsed would otherwise produce colliding
    chunk ids or silently merge two articles.
    """
    if record.ingestion_status != IngestionStatus.READY_FOR_CHUNKING:
        raise ValueError("Document extraction must be reviewed before chunking")
    if not record.human_reviewed:
        raise ValueError("A named extraction reviewer is required before chunking")
    if not act.act_id.strip() or not act.title.strip():
        raise ValueError("Act identity and title must be supplied by a reviewer")
    if act.pdf_page_start < 1 or act.pdf_page_end < act.pdf_page_start or act.pdf_page_end > record.page_count:
        raise ValueError("Act page range is invalid")
    raw_lines: list[str] = []
    line_pages: list[int] = []
    for page in record.pages:
        if act.pdf_page_start <= page.page_number <= act.pdf_page_end:
            page_lines = page.text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
            raw_lines.extend(page_lines)
            line_pages.extend([page.page_number] * len(page_lines))
    lines = normalize_lines("\n".join(raw_lines))
    markers = find_article_markers(lines)
    if not markers:
        raise ValueError("No explicit article markers found; manual segmentation is required")
    duplicates = sorted(number for number, count in Counter(m.article_number for m in markers).items() if count > 1)
    if duplicates:
        raise ValueError(f"Duplicate article numbers require manual segmentation review: {duplicates}")
    marker_lines = {marker.line_index for marker in markers}
    unparsed = [index for index, line in enumerate(lines) if index not in marker_lines and _HEADER_LIKE.match(line)]
    if unparsed:
        raise ValueError(f"{len(unparsed)} article-like header line(s) could not be parsed; manual segmentation is required")

    headings = [(index, line) for index, line in enumerate(lines) if _STRUCTURE.match(line)]
    chunks: list[dict] = []
    for position, marker in enumerate(markers):
        end = markers[position + 1].line_index if position + 1 < len(markers) else len(lines)
        body = lines[marker.line_index][len(marker.header_raw):].strip(" .:;—–-")
        if not body and not any(lines[marker.line_index + 1:end]):
            continue
        text_original = "\n".join(raw_lines[marker.line_index:end]).strip()
        text_normalized = normalize_legal_text("\n".join(lines[marker.line_index:end]))
        pages = [line_pages[i] for i in range(marker.line_index, end) if lines[i]]
        context = [value for index, value in headings if index < marker.line_index][-4:]
        article = marker.article_number
        chunks.append({
            "chunk_id": f"{record.source.source_id}:{act.act_id}:article:{article}",
            "source_id": record.source.source_id,
            "document_id": record.source.source_id,
            "passage_id": f"{record.source.source_id}:{act.act_id}:article:{article}",
            "chunker_version": CHUNKER_VERSION,
            "normalizer_version": NORMALIZER_VERSION,
            "act_id": act.act_id,
            "act_title": act.title,
            "chunk_type": "article_parent",
            "article_number": article,
            "article_header_raw": marker.header_raw,
            "article_number_repaired": marker.repaired,
            "jurisdiction": record.source.jurisdiction,
            "language": record.source.language,
            "version": record.source.version,
            "structure_context": context,
            "pdf_page_start": min(pages) if pages else act.pdf_page_start,
            "pdf_page_end": max(pages) if pages else act.pdf_page_end,
            "text_original": text_original,
            "text_sha256": sha256(text_original.encode("utf-8")).hexdigest(),
            "text_normalized": text_normalized,
            "text_normalized_sha256": sha256(text_normalized.encode("utf-8")).hexdigest(),
            "source_sha256": record.source.source_sha256,
            "verification_status": record.source.verification_status.value,
            "source_verified_by": record.source.verified_by,
            "source_verified_at": record.source.verified_at.isoformat() if record.source.verified_at else None,
            "legal_reviewed_by": record.source.legal_reviewed_by,
            "legal_reviewed_at": record.source.legal_reviewed_at.isoformat() if record.source.legal_reviewed_at else None,
            "rag_eligible": record.source.rag_eligible,
            "rag_eligible_by": record.source.rag_eligible_by,
            "rag_eligible_at": record.source.rag_eligible_at.isoformat() if record.source.rag_eligible_at else None,
            "legal_status": record.source.legal_status.value,
            "ingestion_status": record.ingestion_status.value,
            "human_reviewed_by": record.human_reviewed_by,
            "human_reviewed_at": record.human_reviewed_at.isoformat() if record.human_reviewed_at else None,
            "retrieval_eligible": record.retrieval_eligible,
        })
    return chunks


def mark_chunked(record: IngestionRecord, chunks: list[dict]) -> IngestionRecord:
    if record.ingestion_status != IngestionStatus.READY_FOR_CHUNKING or not chunks:
        raise ValueError("A reviewed document and at least one chunk are required")
    if any(chunk.get("source_id") != record.source.source_id for chunk in chunks):
        raise ValueError("Chunk source identity mismatch")
    record.ingestion_status = IngestionStatus.CHUNKED
    record.status_history.append(IngestionStatus.CHUNKED)
    for chunk in chunks:
        chunk["ingestion_status"] = IngestionStatus.CHUNKED.value
    # Chunking is not indexation: even verified/in-force chunks remain excluded.
    record.index_status = IndexStatus.NOT_INDEXED
    return record
