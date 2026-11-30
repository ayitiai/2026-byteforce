from collections.abc import Iterable, Iterator
from datetime import datetime, timezone
from hashlib import sha256
import re
from typing import Any

from app.embedding.provider import EmbeddingProvider
from app.embedding.multilingual_e5_small import PREPROCESSING_VERSION


class IneligibleChunkError(ValueError):
    pass


def _batches(items: Iterable[dict[str, Any]], batch_size: int) -> Iterator[list[dict[str, Any]]]:
    if batch_size < 1:
        raise ValueError("batch_size must be positive")
    batch: list[dict[str, Any]] = []
    for item in items:
        batch.append(item)
        if len(batch) == batch_size:
            yield batch
            batch = []
    if batch:
        yield batch


def embed_approved_chunks(
    provider: EmbeddingProvider,
    chunks: Iterable[dict[str, Any]],
    *,
    batch_size: int = 32,
) -> Iterator[dict[str, Any]]:
    """Yield embeddings only for reviewed, legally approved chunks.

    Embeddings are necessarily computed before index publication, so this gate
    checks legal/source review and completed chunking rather than the later
    ``retrieval_eligible`` state. It does not persist or activate an index.
    """
    for batch in _batches(chunks, batch_size):
        for chunk in batch:
            if (
                chunk.get("verification_status") != "verified"
                or chunk.get("legal_status") != "in_force"
                or chunk.get("rag_eligible") is not True
                or chunk.get("ingestion_status") != "chunked"
                or not isinstance(chunk.get("source_verified_by"), str)
                or not chunk["source_verified_by"].strip()
                or not chunk.get("source_verified_at")
                or not isinstance(chunk.get("legal_reviewed_by"), str)
                or not chunk["legal_reviewed_by"].strip()
                or not chunk.get("legal_reviewed_at")
                or not isinstance(chunk.get("rag_eligible_by"), str)
                or not chunk["rag_eligible_by"].strip()
                or not chunk.get("rag_eligible_at")
                or not isinstance(chunk.get("human_reviewed_by"), str)
                or not chunk["human_reviewed_by"].strip()
                or not chunk.get("human_reviewed_at")
            ):
                raise IneligibleChunkError("Only legally verified, in-force, reviewed chunks may be embedded")
            if not isinstance(chunk.get("chunk_id"), str) or not chunk["chunk_id"].strip():
                raise ValueError("Each eligible chunk must have a stable chunk_id")
            for identity_field in ("document_id", "passage_id", "chunker_version"):
                if not isinstance(chunk.get(identity_field), str) or not chunk[identity_field].strip():
                    raise ValueError(f"Each eligible chunk must have {identity_field}")
            if chunk.get("language") not in {"fr", "ht"}:
                raise ValueError("Each eligible chunk must have a supported language")
            if not isinstance(chunk.get("text_original"), str) or not chunk["text_original"].strip():
                raise ValueError("Each eligible chunk must have non-empty original text")
            text_digest = sha256(chunk["text_original"].encode("utf-8")).hexdigest()
            if chunk.get("text_sha256") != text_digest:
                raise ValueError("Chunk text hash is missing or does not match its original text")
            if not isinstance(chunk.get("source_sha256"), str) or re.fullmatch(r"[0-9a-f]{64}", chunk["source_sha256"]) is None:
                raise ValueError("Each chunk must retain the SHA-256 of its source document")
        vectors = provider.embed_documents([chunk["text_original"] for chunk in batch])
        if len(vectors) != len(batch):
            raise ValueError("Embedding provider returned the wrong number of vectors")
        for chunk, vector in zip(batch, vectors, strict=True):
            if len(vector) != provider.dimension:
                raise ValueError("Embedding vector dimension differs from provider metadata")
            yield {
                "document_id": chunk["document_id"],
                "passage_id": chunk["passage_id"],
                "chunk_id": chunk["chunk_id"],
                "model_id": provider.model_id,
                "model_revision": provider.model_revision,
                "dimension": provider.dimension,
                "model_config_checksum": provider.config_checksum,
                "preprocessing_version": PREPROCESSING_VERSION,
                "chunker_version": chunk["chunker_version"],
                "language": chunk["language"],
                "source_verification_status": chunk["verification_status"],
                "legal_review_status": "approved",
                "rag_eligible": True,
                "document_checksum": chunk["source_sha256"],
                "chunk_checksum": chunk["text_sha256"],
                "created_at": datetime.now(timezone.utc),
                "embedding": vector,
            }
