# AI.2B — Final schema proposal

## Ownership and namespace

NestJS/TypeORM remains the only owner of application schema and migrations. Keep Supabase-managed `auth`, `storage`, `realtime`, `vault`, and GraphQL objects under Supabase ownership. Application objects belong in `public` unless a deliberate application namespace is adopted consistently in entities, migrations, grants, and connection configuration. The current database has no application relations in `public`, so this proposal is additive and not a description of a deployed schema.

## Vector persistence shape

Extend the existing legal source chunk model with a separate append-oriented embedding table rather than putting an unversioned vector on a shared chunk row. Proposed logical fields:

| Field | Purpose |
|---|---|
| `id` | Stable embedding record identifier |
| `legal_source_chunk_id` | Foreign key to the canonical chunk |
| `embedding_model` | Immutable model identifier (for example, pinned E5 model) |
| `embedding_revision` | Pipeline/configuration revision |
| `dimensions` | Fixed at 384 for the selected model; checked against the vector type |
| `embedding` | `extensions.vector(384)` when pgvector is installed in `extensions` |
| `content_checksum` | Detect chunk-content drift and stale embeddings |
| `eligible` / `approved_at` / `approved_by` | Gate legal content before retrieval |
| `created_at` | Append/version chronology |

Use a uniqueness rule for `(legal_source_chunk_id, embedding_model, embedding_revision, content_checksum)` to make ingestion idempotent. Add a B-tree lookup for source/model/version eligibility and one pgvector index for the selected distance operator after measuring workload. Keep one model/dimension per index. Prefer soft supersession through an explicit version/status record; avoid hard deletion in the routine AI ingestion path.

The embedding data should not duplicate source text. Retrieval joins back to the canonical approved chunk and applies the existing source eligibility rules. Any citation or legal-provenance requirement remains tied to the source/chunk records, not vector metadata.

## Access boundaries

NestJS owns read/write operations and calls the private AI Engine for embedding generation. The AI Engine has no direct PostgreSQL connection in the current design. The backend runtime gets only the table privileges it needs; browser roles receive none. RLS stays enabled on sensitive application tables with explicit policies only if a direct client access path is designed and reviewed. The current connection's `postgres` role and Supabase `service_role` are unsuitable as ordinary runtime identities.

## Migration order (proposal only)

1. Verify project identity and reconcile the existing application schema/history.
2. Agree the runtime/migration role model and fail-closed RLS behavior.
3. In an isolated PostgreSQL environment, install pgvector using a TypeORM migration and add the embedding table, constraints, grants, and indexes.
4. Validate 384-dimensional writes, nearest-neighbor retrieval, stale-content handling, denied-role behavior, and rollback safety.
5. Deploy only through a separately approved release after schema and authorization review.

This proposal has not been applied. The current connection is verdict **D — wrong or unconfirmed target environment** until an authorized hosted project reference is recorded and matched. No production migration is authorized by this document.
