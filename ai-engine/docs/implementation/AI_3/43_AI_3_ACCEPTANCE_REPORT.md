# AI.3 — Retrieval Engine Acceptance Report

**Final status: AI_3_PARTIAL**  
**Date:** 2026-11-30

## Delivered

- Modular dense, lexical, and RRF retrieval services under `app/retrieval/`.
- Real multilingual E5 query encoding with the previously pinned revision, `query:` prefix, 384 dimensions, and L2 normalization.
- Exact parameterized pgvector cosine ranking; no HNSW/IVFFlat index.
- PostgreSQL lexical retrieval over stored chunk reference/content, exact phrase/article-reference matching, and language-aware `simple`/French/English configurations plus conservative Haitian token matching.
- RRF constant 60 by default (bounded configuration), stable chunk-ID merge, deterministic ties, channel ranks, and duplicate removal.
- Strict Pydantic request/result contracts and authenticated `POST /internal/v1/retrieve`, with bounded query/top-k/timeouts and structured fail-closed errors.
- SQL-enforced provenance, verification, applicability, review, RAG, jurisdiction, date, document-type, model/revision, dimension, and normalization gates.
- Retrieval latency/count/model-revision logging without query text, passage content, or database details.
- Unit and opt-in local PostgreSQL/pgvector/real-E5 integration coverage; all seven requested AI.3 documents.

## Verification

Final full AI Engine suite was run with the cached E5 model and `AI_ENGINE_RUN_RETRIEVAL_DB_TESTS=true`:

```text
Ran 34 tests in 43.630s
OK
```

The suite included real cached-revision E5 vectors and actual pgvector vector persistence/search plus PostgreSQL lexical/filtering in a unique temporary schema in `juripredict_ai2b5_test`. A separate latest rerun after expanding exclusion/no-result assertions reported:

```text
Ran 3 tests in 35.156s
OK
SYNTHETIC_METRICS recall@5=1.000 precision@5=0.200 mrr=1.000 ndcg@5=1.000 total_ms_avg=119.946 duplicate_rate=0.000 query_embedding_ms_avg=30.718 vector_search_ms_avg=46.243 lexical_search_ms_avg=42.028 fusion_ms_avg=0.027
```

The database catalog confirmed zero leftover `ai3_test_*` schemas after teardown. The existing public tables had zero source, chunk, and embedding rows and lacked required eligibility columns; the public repository therefore failed closed as designed.

## Blocking gaps and limitations

1. **Schema metadata:** the local backend schema has no `sourceVerificationStatus`, `legalApplicabilityStatus`, `ragEligible`, `extractionReviewStatus`, or `chunkReviewStatus`. The AI Engine returns no public-schema results until the backend migration owner adds and reviews these fields and their canonical allowed values. No AI.3 migration or synthetic legal approval was introduced.
2. **Legal corpus and evaluation:** there are no eligible stored legal passages. All 15 prepared evaluation cases remain pending legal/human review. Synthetic scores are not legal validation.
3. **Trace fields:** current schema has no canonical document source hash or page number, so those contract values are `null`.
4. **Historical law:** retrieval applies current-law gates only. The schema has no explicit supersession chain; historical-law queries are unsupported.
5. **Production DB access:** this phase permits only loopback `*_test` databases. No production/development URL or database role was configured. Production least-privilege and NestJS-to-AI networking remain future reviewed work.
6. **Lexical index/performance:** the French-only stored GIN vector is not used by the multilingual dynamic query. Synthetic latency is not representative of a legal corpus.

## Safety and route status

- Supabase DEVELOPMENT, production, and staging were not accessed.
- No TypeORM or remote migrations ran; no frontend files changed.
- Temporary integration schemas and fixtures were dropped. No verified legal document was indexed.
- The AI Engine remains intended for private NestJS calls; no public binding or frontend connection was added.
- `/answers`, `/analyze`, and `/explain` still return HTTP 503 `rag_pipeline_not_ready`. No LLM answer generation was added.
- No migration execution or AI.4 work is authorized by this report.

See [37_RETRIEVAL_ENGINE_ARCHITECTURE.md](37_RETRIEVAL_ENGINE_ARCHITECTURE.md) through [42_RETRIEVAL_EVALUATION_REPORT.md](42_RETRIEVAL_EVALUATION_REPORT.md) for architecture, implementation details, gates, and evaluation limits.
