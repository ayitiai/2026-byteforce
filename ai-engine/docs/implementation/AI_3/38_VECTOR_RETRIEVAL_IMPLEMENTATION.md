# AI.3 — Dense Vector Retrieval

## Implementation

`RetrievalService` calls the existing lazy `EmbeddingRuntime`; the adapter remains pinned to `intfloat/multilingual-e5-small` revision `fd1525a9fd15316a2d503bf26ab031a61d056e98`. Query text is prepared by the existing `query:` prefix, encoded to 384 dimensions, L2 normalized, and checked for finite values and exact dimension. Model files are loaded locally only; no retrieval startup download was added.

`PostgresRetrievalRepository.search_vector` uses parameterized asyncpg SQL against `legal_chunk_embeddings.embedding`, restricts model ID/revision, preprocessing version, 384 dimensions, and L2 normalization, and orders by exact cosine distance using `OPERATOR(extensions.<=>)`. Chunk ID is the deterministic secondary order. It applies source and chunk eligibility predicates inside SQL. The caller limits `top_k` to 50; dense candidates are capped at 100. No approximate vector index is used.

The database URL is never returned or logged. This phase additionally requires a loopback host and database name ending in `_test`; all pooled sessions default to read-only. Missing tables, columns, or expected pgvector placement fail closed as `503 retrieval_not_ready`.

## Verification

The opt-in integration test generated real cached-revision E5 vectors for synthetic Haitian Creole, French, and English passages, inserted them into a unique temporary schema in `juripredict_ai2b5_test`, and executed exact pgvector retrieval. The test drops the schema during teardown. See [42_RETRIEVAL_EVALUATION_REPORT.md](42_RETRIEVAL_EVALUATION_REPORT.md) for exact run results.

No synthetic passage is a verified legal source. The public application schema was separately queried read-only and contains zero source, chunk, and embedding rows; the full public repository refuses access because mandatory eligibility columns are absent.

## Limitations

Exact retrieval mechanics are tested on a tiny synthetic corpus, not production-scale volume. `page_number` and `source_hash` are returned as `null` because no corresponding canonical fields exist; this is explicit absence, not inferred metadata. Model timing includes CPU inference and varies with cache warmth and host load.
