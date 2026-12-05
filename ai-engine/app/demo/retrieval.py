"""Hybrid retrieval over the demo schema (dense E5 + French full-text + RRF).

Read-only, loopback *_test database only. Explicit article references in the
question ("article 12-1") are matched exactly and ranked first on the lexical
side, so a cited article number is retrieved even when its text is noisy.
"""

from __future__ import annotations

import re
from urllib.parse import urlsplit

import asyncpg

from app.demo.config import LOOPBACK
from app.embedding.multilingual_e5_small import APPROVED_MODEL_REVISION, MODEL_ID, PREPROCESSING_VERSION
from app.retrieval.fusion import reciprocal_rank_fusion

CORPORA = ("CONSTITUTIONAL_RAG", "PENAL_RAG")
_ARTICLE_NUMBER = r"(?:premier|1er|\d+(?:\s*[-.]\s*\d+)?)"
# "article 135", "art. 24-2", "articles 24-2, 26 et 27", "atik 24-2 ak 26" (Creole).
_ARTICLE_REF = re.compile(
    rf"(?i)\b(?:art(?:icles?|\.)?|atik)\s*({_ARTICLE_NUMBER}(?:\s*(?:,|et|ak|and|&)\s*{_ARTICLE_NUMBER})*)\b"
)
# Table-of-contents passages (rows of leader dots): their titles match almost any
# question in full-text search, but they hold no legal provision.
_NOT_TOC = " AND c.text_normalized !~ '([.…]{4,}.*){3}'"

_SELECT = """
    SELECT c.id::text AS chunk_id, s.id::text AS document_id, s.source_key, s.title AS document_title,
           s.corpus_id, s.document_type, s.official_url, s.applicability_note, s.extraction_method,
           c.article_number, c.article_number_status, c.article_label, c.page_start, c.page_end,
           c.structure_context, c.text_normalized AS content
      FROM demo.chunk c
      JOIN demo.source s ON s.id = c.source_id
"""


class DemoRetrievalUnavailable(RuntimeError):
    pass


def article_references(question: str) -> list[str]:
    refs = []
    for match in _ARTICLE_REF.finditer(question):
        for number in re.findall(_ARTICLE_NUMBER, match.group(1), flags=re.IGNORECASE):
            value = re.sub(r"\s+", "", number.lower()).replace(".", "-")
            refs.append("1" if value in {"premier", "1er"} else value)
    return list(dict.fromkeys(refs))


class DemoRetrievalRepository:
    def __init__(self, database_url: str) -> None:
        self._database_url = database_url
        self._pool: asyncpg.Pool | None = None

    async def _get_pool(self) -> asyncpg.Pool:
        parsed = urlsplit(self._database_url)
        if parsed.hostname not in LOOPBACK or not parsed.path.lstrip("/").endswith("_test"):
            raise DemoRetrievalUnavailable("Demo retrieval is restricted to a loopback *_test database")
        if self._pool is None:
            try:
                self._pool = await asyncpg.create_pool(
                    self._database_url, min_size=1, max_size=4, command_timeout=10,
                    server_settings={"default_transaction_read_only": "on"},
                )
            except Exception as exc:
                raise DemoRetrievalUnavailable("Demo database connection is unavailable") from exc
        return self._pool

    async def hybrid_search(
        self, question: str, vector: list[float], corpora: list[str], *, candidates: int, top_k: int,
        exclude_sources: list[str] | None = None, exclude_chunk_ids: list[str] | None = None,
    ) -> list[dict]:
        corpora = [c for c in corpora if c in CORPORA] or list(CORPORA)
        excluded = list(exclude_sources or [])
        excluded_chunks = list(exclude_chunk_ids or [])
        pool = await self._get_pool()
        literal = "[" + ",".join(format(v, ".9g") for v in vector) + "]"
        async with pool.acquire() as conn:
            dense = await conn.fetch(
                _SELECT + """
                  JOIN demo.embedding e ON e.chunk_id = c.id
                 WHERE s.corpus_id = ANY($2::text[]) AND NOT (s.source_key = ANY($7::text[]))
                   AND NOT (c.id = ANY($8::uuid[]))""" + _NOT_TOC + """
                   AND e.embedding_model = $3 AND e.model_revision = $4 AND e.preprocessing_version = $5
                   AND e.chunk_checksum = c.text_sha256
                 ORDER BY e.embedding OPERATOR(extensions.<=>) $1::extensions.vector, c.id
                 LIMIT $6""",
                literal, corpora, MODEL_ID, APPROVED_MODEL_REVISION, PREPROCESSING_VERSION, candidates, excluded,
                excluded_chunks,
            )
            exact = []
            refs = article_references(question)
            if refs:
                exact = await conn.fetch(
                    _SELECT + """ WHERE s.corpus_id = ANY($1::text[]) AND c.article_number = ANY($2::text[])
                                   AND NOT (s.source_key = ANY($4::text[])) AND NOT (c.id = ANY($5::uuid[]))
                                 ORDER BY c.part_index, c.id LIMIT $3""",
                    corpora, refs, candidates, excluded, excluded_chunks,
                )
            # OR-semantics full-text query, ranked: natural-language questions
            # rarely contain every term of the relevant article.
            lexical = await conn.fetch(
                _SELECT + """,
                   LATERAL (SELECT NULLIF(replace(plainto_tsquery('french', $1)::text, '&', '|'), '')::tsquery AS q) query
                 WHERE s.corpus_id = ANY($2::text[]) AND query.q IS NOT NULL AND c.search @@ query.q
                   AND NOT (s.source_key = ANY($4::text[])) AND NOT (c.id = ANY($5::uuid[]))""" + _NOT_TOC + """
                 ORDER BY ts_rank_cd(c.search, query.q) DESC, c.id
                 LIMIT $3""",
                question, corpora, candidates, excluded, excluded_chunks,
            )
        fused = reciprocal_rank_fusion([dict(r) for r in dense], [dict(r) for r in lexical], constant=60, limit=candidates)
        # Explicitly requested articles come first; the fused ranking fills the rest.
        pinned = [{**dict(r), "vector_rank": None, "lexical_rank": None, "rrf_score": 1 / 61, "exact_article": True} for r in exact]
        pinned_ids = {row["chunk_id"] for row in pinned}
        ranked = (pinned + [row for row in fused if row["chunk_id"] not in pinned_ids])[:top_k]
        for final_rank, row in enumerate(ranked, start=1):
            row["final_rank"] = final_rank
        return ranked

    async def replacement_only_chunks(self, source_key: str, base_source_key: str) -> list[str]:
        """Chunks of `source_key` whose article also exists in `base_source_key`.

        Such a chunk is only used to replace the base text of its article; it is
        not searched on its own, so the base ranking is not disturbed."""
        pool = await self._get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """SELECT c.id::text FROM demo.chunk c JOIN demo.source s ON s.id = c.source_id
                    WHERE s.source_key = $1 AND c.article_number IN (
                      SELECT b.article_number FROM demo.chunk b JOIN demo.source bs ON bs.id = b.source_id
                       WHERE bs.source_key = $2 AND b.article_number IS NOT NULL)""",
                source_key, base_source_key,
            )
        return [row["id"] for row in rows]

    async def source_articles(self, source_key: str, article_numbers: list[str]) -> dict[str, dict]:
        """First passage of each requested article in one source (constitutional version selection)."""
        if not article_numbers:
            return {}
        pool = await self._get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                _SELECT + """ WHERE s.source_key = $1 AND c.article_number = ANY($2::text[])
                             ORDER BY c.article_number, c.part_index""",
                source_key, article_numbers,
            )
        found: dict[str, dict] = {}
        for row in rows:
            found.setdefault(row["article_number"], {**dict(row), "vector_rank": None, "lexical_rank": None})
        return found

    async def chunk_articles(self, chunk_ids: list[str]) -> dict[str, str | None]:
        """Article number of each chunk (used to score citations in evaluations)."""
        if not chunk_ids:
            return {}
        pool = await self._get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                "SELECT id::text AS chunk_id, article_number FROM demo.chunk WHERE id = ANY($1::uuid[])", chunk_ids
            )
        return {row["chunk_id"]: row["article_number"] for row in rows}

    async def corpus_status(self) -> list[dict]:
        pool = await self._get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """SELECT s.corpus_id, count(DISTINCT s.id)::int AS sources, count(c.id)::int AS chunks
                     FROM demo.source s LEFT JOIN demo.chunk c ON c.source_id = s.id GROUP BY s.corpus_id"""
            )
        return [dict(r) for r in rows]

    async def close(self) -> None:
        if self._pool is not None:
            await self._pool.close()
            self._pool = None
