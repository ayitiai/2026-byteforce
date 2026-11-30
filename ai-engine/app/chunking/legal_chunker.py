from dataclasses import dataclass
from hashlib import sha256
import re
from app.document_processing.models import IndexStatus, IngestionRecord, IngestionStatus

ARTICLE = re.compile(r"(?im)^\s*(?:Article|Art\.)\s*([0-9]+(?:\s*(?:bis|ter|quater))?)\b\s*[.:—–-]?\s*")
STRUCTURE = re.compile(r"(?im)^\s*((?:LIVRE|TITRE|CHAPITRE|SECTION)\s+[^\n]+)\s*$")
CHUNKER_VERSION = "legal-article-regex-v1"


@dataclass(frozen=True)
class ActSegment:
    act_id: str
    title: str
    pdf_page_start: int
    pdf_page_end: int


def chunk_reviewed_act(record: IngestionRecord, act: ActSegment) -> list[dict]:
    """Create page-bounded article chunks only from a reviewed, explicitly segmented act."""
    if record.ingestion_status != IngestionStatus.READY_FOR_CHUNKING:
        raise ValueError("Document extraction must be reviewed before chunking")
    if not record.human_reviewed:
        raise ValueError("A named extraction reviewer is required before chunking")
    if not act.act_id.strip() or not act.title.strip():
        raise ValueError("Act identity and title must be supplied by a reviewer")
    if act.pdf_page_start < 1 or act.pdf_page_end < act.pdf_page_start or act.pdf_page_end > record.page_count:
        raise ValueError("Act page range is invalid")
    selected = [p for p in record.pages if act.pdf_page_start <= p.page_number <= act.pdf_page_end]
    joined = "\n".join(f"\n[[PDF_PAGE:{p.page_number}]]\n{p.text}" for p in selected)
    markers = list(ARTICLE.finditer(joined))
    if not markers:
        raise ValueError("No explicit article markers found; manual segmentation is required")
    headings = [(m.start(), " ".join(m.group(1).split())) for m in STRUCTURE.finditer(joined)]
    chunks: list[dict] = []
    for index, marker in enumerate(markers):
        end = markers[index + 1].start() if index + 1 < len(markers) else len(joined)
        raw = joined[marker.end():end].strip()
        page_numbers = [int(v) for v in re.findall(r"\[\[PDF_PAGE:(\d+)\]\]", joined[marker.start():end])]
        content = re.sub(r"\[\[PDF_PAGE:\d+\]\]", "", raw).strip()
        if not content:
            continue
        article = marker.group(1).replace(" ", "")
        context = [value for pos, value in headings if pos < marker.start()][-4:]
        chunks.append({
            "chunk_id": f"{record.source.source_id}:{act.act_id}:article:{article}",
            "source_id": record.source.source_id,
            "document_id": record.source.source_id,
            "passage_id": f"{record.source.source_id}:{act.act_id}:article:{article}",
            "chunker_version": CHUNKER_VERSION,
            "act_id": act.act_id,
            "act_title": act.title,
            "chunk_type": "article_parent",
            "article_number": article,
            "jurisdiction": record.source.jurisdiction,
            "language": record.source.language,
            "version": record.source.version,
            "structure_context": context,
            "pdf_page_start": min(page_numbers) if page_numbers else act.pdf_page_start,
            "pdf_page_end": max(page_numbers) if page_numbers else act.pdf_page_end,
            "text_original": content,
            "text_sha256": sha256(content.encode("utf-8")).hexdigest(),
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
