from __future__ import annotations

import asyncio
import logging
import time

import asyncpg
from app.core.config import Settings
from app.embedding.multilingual_e5_small import APPROVED_MODEL_REVISION
from app.embedding.runtime import EmbeddingRuntime, EmbeddingRuntimeNotReady
from app.retrieval.fusion import reciprocal_rank_fusion
from app.retrieval.models import RetrievalPassage, RetrievalRequest, RetrievalResponse, RetrievalTimings
from app.retrieval.postgres import PostgresRetrievalRepository, RetrievalSchemaUnavailable

logger = logging.getLogger(__name__)


class RetrievalNotReady(RuntimeError):
    pass


class RetrievalInvalidQuery(ValueError):
    pass


class RetrievalService:
    def __init__(self, embedding_runtime: EmbeddingRuntime, repository: PostgresRetrievalRepository, settings: Settings) -> None:
        self._embedding_runtime = embedding_runtime
        self._repository = repository
        self._settings = settings

    async def retrieve(self, request: RetrievalRequest) -> RetrievalResponse:
        if request.top_k > self._settings.retrieval_max_top_k:
            raise RetrievalInvalidQuery("top_k exceeds configured maximum")
        started = time.perf_counter()
        try:
            async with asyncio.timeout(self._settings.retrieval_timeout_seconds):
                t = time.perf_counter()
                try:
                    query_vector = await self._embedding_runtime.embed_query(request.query)
                except ValueError as exc:
                    raise RetrievalInvalidQuery("Query cannot be embedded within the configured model limits") from exc
                query_embedding_ms = _ms(t)
                if len(query_vector) != 384:
                    raise RetrievalNotReady("Query embedding dimension mismatch")

                candidate_limit = min(request.top_k * 4, 100)
                t = time.perf_counter()
                dense_rows, eligible_count = await self._repository.search_vector(query_vector, request, candidate_limit)
                vector_search_ms = _ms(t)
                t = time.perf_counter()
                lexical_rows, lexical_eligible_count = await self._repository.search_lexical(request, candidate_limit)
                lexical_search_ms = _ms(t)
                if eligible_count != lexical_eligible_count:
                    raise RetrievalNotReady("Eligibility count changed during retrieval")
                t = time.perf_counter()
                hybrid_rows = reciprocal_rank_fusion(
                    dense_rows, lexical_rows, constant=self._settings.retrieval_rrf_constant, limit=request.top_k
                )
                hybrid_fusion_ms = _ms(t)
        except (RetrievalSchemaUnavailable, EmbeddingRuntimeNotReady) as exc:
            raise RetrievalNotReady("Retrieval dependencies are not ready") from exc
        except asyncpg.PostgresError as exc:
            logger.warning("retrieval_database_error sqlstate=%s", exc.sqlstate or "unknown")
            raise RetrievalNotReady("Retrieval database query failed") from exc

        dense = _ranked(dense_rows[:request.top_k], "vector_rank")
        lexical = _ranked(lexical_rows[:request.top_k], "lexical_rank")
        response = RetrievalResponse(
            contract_version="legal-retrieval/v1",
            dense=dense,
            lexical=lexical,
            hybrid=[
                RetrievalPassage.model_validate({key: value for key, value in row.items() if key in RetrievalPassage.model_fields})
                for row in hybrid_rows
            ],
            timings=RetrievalTimings(
                query_embedding_ms=query_embedding_ms,
                vector_search_ms=vector_search_ms,
                lexical_search_ms=lexical_search_ms,
                hybrid_fusion_ms=hybrid_fusion_ms,
                total_ms=_ms(started),
                eligible_document_count=eligible_count,
                retrieved_passage_count=len(hybrid_rows),
                model_revision=APPROVED_MODEL_REVISION,
            ),
        )
        logger.info(
            "retrieval_complete eligible_documents=%d passages=%d query_embedding_ms=%.2f vector_search_ms=%.2f lexical_search_ms=%.2f hybrid_fusion_ms=%.2f total_ms=%.2f model_revision=%s",
            eligible_count, len(hybrid_rows), query_embedding_ms, vector_search_ms, lexical_search_ms,
            hybrid_fusion_ms, response.timings.total_ms, APPROVED_MODEL_REVISION,
        )
        return response


def _ranked(rows: list[dict], field: str) -> list[RetrievalPassage]:
    result = []
    for rank, row in enumerate(rows, start=1):
        shaped = {key: value for key, value in row.items() if key in RetrievalPassage.model_fields}
        shaped[field] = rank
        shaped["final_rank"] = rank
        result.append(RetrievalPassage.model_validate(shaped))
    return result


def _ms(start: float) -> float:
    return round((time.perf_counter() - start) * 1000, 3)
