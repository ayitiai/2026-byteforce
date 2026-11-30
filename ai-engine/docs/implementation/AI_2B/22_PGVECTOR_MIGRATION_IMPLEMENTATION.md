# AI.2B.4 — pgvector migration implementation

**Implementation status: migration authored; not applied or live-verified.**

`backend/src/migrations/1794879000000-LegalChunkEmbeddings.ts` is the new TypeORM migration. It checks the installed extension's namespace and stops if `vector` exists outside `extensions`; if absent, it creates the extension in `extensions`. It then creates the additive `public.legal_chunk_embeddings` table using `extensions.vector(384)`, a source-chunk FK, metadata constraints, uniqueness, and a B-tree lookup index. No approximate index is created. RLS is enabled and `PUBLIC`, `anon`, and `authenticated` receive no table privileges. The down path drops only the new table and deliberately leaves pgvector installed because it may be shared.

The datasource has `installExtensions: false`. This is required because the installed TypeORM PostgreSQL driver otherwise attempts its own `CREATE EXTENSION` during initialization when it sees vector metadata, bypassing the migration's schema/location check. `synchronize` remains false. No roles, broad grants, policies, API exposure configuration, or RLS bypass changes were added.

The migration has not been rehearsed on PostgreSQL. Extension version/namespace, extension-schema exposure and privileges, TypeORM transaction behavior, vector type resolution, and the extension's 384-dimension behavior remain unverified on the target. Do not run it until the preflight and backup blockers in report 21 are resolved.
