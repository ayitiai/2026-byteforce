from __future__ import annotations

import re
from urllib.parse import urlsplit

import asyncpg

from app.embedding.multilingual_e5_small import MODEL_ID, APPROVED_MODEL_REVISION, PREPROCESSING_VERSION
from app.retrieval.models import RetrievalRequest


REQUIRED_COLUMNS = {
    "legal_source": {
        "id", "title", "sourceType", "jurisdiction", "language", "version", "publishedAt", "inForce", "effectiveFrom",
        "repealedAt", "verificationStatus", "verifiedAt", "verifiedBy", "sourceVerificationStatus",
        "legalApplicabilityStatus", "ragEligible",
    },
    "legal_source_chunk": {
        "id", "source-id", "reference", "content", "language", "extractionReviewStatus",
        "chunkReviewStatus", "ragEligible",
    },
    "legal_chunk_embeddings": {
        "chunk_id", "embedding", "embedding_model", "model_revision", "embedding_dimension",
        "normalization_method", "preprocessing_version",
    },
}

ELIGIBILITY_SQL = '''
    s."jurisdiction"::text = ANY($2::text[])
    AND s."verificationStatus" = 'validated'
    AND s."sourceVerificationStatus" = 'verified'
    AND s."verifiedAt" IS NOT NULL AND NULLIF(BTRIM(s."verifiedBy"), '') IS NOT NULL
    AND s."legalApplicabilityStatus" = 'approved'
    AND s."ragEligible" IS TRUE AND c."ragEligible" IS TRUE
    AND c."extractionReviewStatus" = 'approved'
    AND c."chunkReviewStatus" = 'approved'
    AND s."inForce" IS TRUE
    AND (s."effectiveFrom" IS NULL OR s."effectiveFrom" <= $3::date)
    AND (s."publishedAt" IS NULL OR s."publishedAt" <= $3::date)
    AND (s."repealedAt" IS NULL OR s."repealedAt" > $3::date)
'''
ELIGIBILITY_COUNT_SQL = ELIGIBILITY_SQL.replace('$2::text[]', '$1::text[]').replace('$3::date', '$2::date')

def _base_select(schema: str) -> str:
    return f'''
    SELECT c.id::text AS chunk_id, s.id::text AS document_id, s.title AS document_title,
           c.reference AS article_reference, NULL::integer AS page_number,
           c.language AS language, c.content AS content, s."sourceType"::text AS document_type,
           s.version AS document_version,
           s."legalApplicabilityStatus" AS legal_status,
           e.embedding_model AS embedding_model, e.model_revision AS embedding_model_revision
      FROM "{schema}".legal_source_chunk c
      JOIN "{schema}".legal_source s ON s.id = c."source-id"
      JOIN LATERAL (
          SELECT stored.* FROM "{schema}".legal_chunk_embeddings stored
           WHERE stored.chunk_id = c.id AND stored.embedding_model = $5
             AND stored.model_revision = $6 AND stored.preprocessing_version = $7
             AND stored.embedding_dimension = 384 AND stored.normalization_method = 'l2'
           ORDER BY stored.chunker_version, stored.id LIMIT 1
      ) e ON true
     WHERE {ELIGIBILITY_SQL}
       AND ($4::text[] IS NULL OR s."sourceType"::text = ANY($4::text[]))
'''


class RetrievalSchemaUnavailable(RuntimeError):
    pass


class PostgresRetrievalRepository:
    def __init__(self, database_url: str = "", *, schema: str = "public") -> None:
        if re.fullmatch(r"[a-z][a-z0-9_]{0,62}", schema) is None:
            raise ValueError("Invalid PostgreSQL schema identifier")
        self._database_url = database_url
        self._schema = schema
        self._pool: asyncpg.Pool | None = None

    async def _get_pool(self) -> asyncpg.Pool:
        if not self._database_url:
            raise RetrievalSchemaUnavailable("Retrieval database is not configured")
        parsed = urlsplit(self._database_url)
        if (
            parsed.scheme not in {"postgres", "postgresql"}
            or parsed.hostname not in {"127.0.0.1", "localhost", "::1"}
            or not parsed.path.lstrip("/").endswith("_test")
        ):
            raise RetrievalSchemaUnavailable("Retrieval is restricted to the isolated local database")
        if self._pool is None:
            try:
                self._pool = await asyncpg.create_pool(
                    self._database_url, min_size=1, max_size=4, command_timeout=5,
                    server_settings={"default_transaction_read_only": "on"},
                )
            except Exception as exc:
                raise RetrievalSchemaUnavailable("Retrieval database connection is unavailable") from exc
        return self._pool

    async def _validate_schema(self, conn: asyncpg.Connection) -> None:
        rows = await conn.fetch(
            """SELECT table_name, column_name FROM information_schema.columns
               WHERE table_schema = $1 AND table_name = ANY($2::text[])""",
            self._schema, list(REQUIRED_COLUMNS),
        )
        columns: dict[str, set[str]] = {table: set() for table in REQUIRED_COLUMNS}
        for row in rows:
            columns[row["table_name"]].add(row["column_name"])
        missing = [f"{table}.{column}" for table, required in REQUIRED_COLUMNS.items() for column in required - columns[table]]
        if missing:
            raise RetrievalSchemaUnavailable("Required legal eligibility metadata is absent")
        vector = await conn.fetchval("SELECT EXISTS (SELECT 1 FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace WHERE e.extname='vector' AND n.nspname='extensions')")
        if not vector:
            raise RetrievalSchemaUnavailable("pgvector is unavailable in the expected schema")

    async def _eligible_count(self, conn: asyncpg.Connection, request: RetrievalRequest) -> int:
        eligibility_sql = ELIGIBILITY_COUNT_SQL + '\nAND ($3::text[] IS NULL OR s."sourceType"::text = ANY($3::text[]))'
        return await conn.fetchval(
            f'''SELECT count(DISTINCT s.id)::int FROM "{self._schema}".legal_source s
                JOIN "{self._schema}".legal_source_chunk c ON c."source-id"=s.id
                WHERE {eligibility_sql}''',
            request.jurisdictions, request.as_of, request.document_types,
        )

    async def search_vector(self, vector: list[float], request: RetrievalRequest, limit: int) -> tuple[list[dict], int]:
        pool = await self._get_pool()
        async with pool.acquire() as conn:
            await self._validate_schema(conn)
            count = await self._eligible_count(conn, request)
            rows = await conn.fetch(
                _base_select(self._schema) + ''' ORDER BY e.embedding OPERATOR(extensions.<=>) $1::extensions.vector(384), c.id
                                  LIMIT $8''',
                "[" + ",".join(format(value, ".9g") for value in vector) + "]",
                request.jurisdictions, request.as_of, request.document_types, MODEL_ID, APPROVED_MODEL_REVISION, PREPROCESSING_VERSION, limit,
            )
        return [dict(row) for row in rows], count

    async def search_lexical(self, request: RetrievalRequest, limit: int) -> tuple[list[dict], int]:
        pool = await self._get_pool()
        config = {"ht": "simple", "fr": "french", "en": "english"}[request.language]
        sql = _base_select(self._schema) + '''
            AND (
                c.reference ILIKE '%' || $1 || '%'
                OR strpos(lower(c.content), lower($1)) > 0
                OR to_tsvector($8::regconfig, coalesce(c.reference, '') || ' ' || coalesce(c.content, ''))
                   @@ websearch_to_tsquery($8::regconfig, $1)
                OR ($9::boolean AND NOT EXISTS (
                    SELECT 1 FROM unnest(regexp_split_to_array(
                        regexp_replace(lower($1), '[[:punct:]]+', ' ', 'g'), '\\s+'
                    )) AS token
                    WHERE token <> '' AND NOT (token = ANY(regexp_split_to_array(
                        regexp_replace(lower(coalesce(c.reference, '') || ' ' || c.content), '[[:punct:]]+', ' ', 'g'), '\\s+'
                    )))
                ))
            )
            ORDER BY (strpos(lower(c.content), lower($1)) > 0) DESC,
                     ts_rank_cd(to_tsvector($8::regconfig, coalesce(c.reference, '') || ' ' || coalesce(c.content, '')),
                                websearch_to_tsquery($8::regconfig, $1)) DESC,
                     c.reference, c.id
            LIMIT $10'''
        async with pool.acquire() as conn:
            await self._validate_schema(conn)
            count = await self._eligible_count(conn, request)
            rows = await conn.fetch(
                sql, request.query, request.jurisdictions, request.as_of, request.document_types,
                MODEL_ID, APPROVED_MODEL_REVISION,
                PREPROCESSING_VERSION, config, request.language == "ht", limit,
            )
        return [dict(row) for row in rows], count

    async def close(self) -> None:
        if self._pool is not None:
            await self._pool.close()
            self._pool = None
