# AI.2B.5 — Isolated TypeORM migration results

**Target:** `juripredict_ai2b5_test` on loopback PostgreSQL 17.12. This is not a Supabase database.

The guarded TypeORM runner applied all nine baseline migrations because they create the required `public.legal_source_chunk` FK target and the related schema needed by the integration fixture. It then applied `LegalChunkEmbeddings1794879000000`. All ten migrations completed successfully. No migration was faked or repaired.

The new migration installed pgvector 0.8.7 into `extensions` and created `public.legal_chunk_embeddings` with `extensions.vector(384)`, the source-chunk UUID FK, uniqueness, checks, RLS, and the B-tree lookup index. The test schema verifier passed: 10/10 migration rows, 11/11 application tables, RLS on all 11 application tables plus migration history, 19 expected indexes, 12 primary keys, 10 foreign keys, five unique constraints, and seven check constraints. The `embedding` catalog type is `extensions.vector(384)`.

No HNSW or IVFFlat index was created. There were no persistent test rows after the suite cleanup. No DEVELOPMENT, staging, or production migration was applied.
