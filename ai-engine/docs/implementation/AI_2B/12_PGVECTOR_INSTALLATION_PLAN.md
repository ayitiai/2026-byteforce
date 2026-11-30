# AI.2B — pgvector installation plan

## Observed state

The live catalog reports pgvector as **available but not installed**. The `vector` type is absent, and no app relations exist in `public`. No extension installation, table creation, or migration was attempted.

Supabase's pgvector guide documents the extension workflow and vector similarity use. The upstream pgvector project documents `vector` storage and supported indexing/operators. A 384-dimensional E5 embedding is within the upstream `vector` type's 2,000-dimension limit. This capacity is a documented compatibility assessment, not a live type test: the extension is not installed on this database.

References: [Supabase pgvector guide](https://supabase.com/docs/guides/database/extensions/pgvector), [pgvector upstream documentation](https://github.com/pgvector/pgvector).

## Proposed controlled installation (future change only)

1. Confirm the authorized hosted project ref and use a disposable development database for implementation tests first.
2. Confirm the Supabase-supported pgvector version available at deployment time. Record the chosen extension version in the migration and deployment notes.
3. Add an additive **TypeORM** migration, owned by NestJS, to install the extension into the Supabase extension namespace (normally `extensions`) and create the vector storage schema/table. Do not introduce an independent Supabase migration stream for application objects.
4. Explicitly schema-qualify the column type as `extensions.vector(384)` if the server installs the extension there. Ensure the query `search_path` can resolve pgvector operators/functions or qualify them consistently.
5. Add a fixed model/dimension contract, source-chunk foreign key, model/version/checksum metadata, eligibility/approval fields, and an index selected from measured corpus/query volume. Prevent mixed embedding dimensions in one index.
6. Define backend-only grants/RLS behavior in the same reviewed migration sequence. Keep ownership with the migration identity and do not grant the AI Engine broad schema privileges.
7. Test migration up/down semantics, insertion, cosine-distance retrieval, model version separation, and role denial on an isolated database before any hosted deployment.

No commands from this plan were executed. In particular, the extension was not installed and no migration was written or run.
