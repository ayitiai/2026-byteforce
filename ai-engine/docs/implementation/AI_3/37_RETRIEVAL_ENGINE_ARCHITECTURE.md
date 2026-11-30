# AI.3 — Retrieval Engine Architecture

**Status:** AI.3 partial; retrieval code is implemented, while the application schema is not ready for approved legal retrieval.

## Request path

```text
NestJS private caller
  -> POST /internal/v1/retrieve (Bearer service token, strict Pydantic request)
  -> cached multilingual-e5-small query embedding (`query:`; pinned revision; 384D; L2)
  -> read-only PostgreSQL pool on loopback, database name ending `_test`
       -> exact cosine vector ranking from public.legal_chunk_embeddings
       -> language-aware lexical ranking from legal_source_chunk reference/content
       -> SQL eligibility predicates on source and chunk rows
  -> RRF (k=60), deterministic chunk-id tie break
  -> dense, lexical and hybrid traceable rankings plus timing counters
```

The retrieval route is authenticated by the existing internal service token. API docs remain disabled. The service never invokes the LLM provider. `/answers`, `/analyze`, and `/explain` retain their authenticated `503 rag_pipeline_not_ready` behavior. NestJS remains the intended caller; the frontend does not call this service.

The repository has no AI.3 TypeORM or Alembic migration. It reuses `public.legal_source`, `public.legal_source_chunk`, and `public.legal_chunk_embeddings`. A private `schema` argument exists for the opt-in integration test only; production defaults to `public`, and the database host/name are constrained to loopback and `*_test` in this phase.

## Current readiness gate

The test database has the three tables and pgvector, but its source/chunk metadata lacks `sourceVerificationStatus`, `legalApplicabilityStatus`, `ragEligible`, `extractionReviewStatus`, and `chunkReviewStatus`. The repository checks the catalog before querying and refuses retrieval if any required field is absent. It therefore returns no passage from the present schema. The gate is intentionally not weakened to make incomplete metadata appear approved.

The local test schema also contains no source documents, chunks, or embeddings. AI.2B.5's previous E5/pgvector persistence rehearsal used a disposable fixture and removed it. AI.3's temporary integration fixture tests SQL behavior but is not a legal corpus.

## Timeouts and observability

Query embedding concurrency is bounded by the existing runtime semaphore. Retrieval `top_k` is bounded to 1–50; database candidates are capped at 100 per ranking; SQL command timeout is five seconds; the request timeout is configurable from 1–30 seconds. Logs contain timings, eligible-document and passage counts, and model revision only—never query text, passages, database URL, or secret values.

The PostgreSQL pool sets `default_transaction_read_only=on`; it is created lazily and closed on application shutdown. No HNSW/IVFFlat index is used or created. Exact cosine search is the baseline.

## Outstanding design decisions

- Add and review the missing legal/provenance/review fields through the backend's migration ownership process before any legal passage can become eligible.
- Define production AI Engine database credentials and a least-privilege backend-only read policy. Direct AI Engine production DB access is not authorized by AI.3.
- Decide how a verified source-file checksum and page numbers become canonical database metadata; current tables do not expose them.
- Benchmark exact search at realistic approved-corpus size before considering approximate indexes.
- Obtain a legally reviewed multilingual gold set before claiming legal retrieval quality.
