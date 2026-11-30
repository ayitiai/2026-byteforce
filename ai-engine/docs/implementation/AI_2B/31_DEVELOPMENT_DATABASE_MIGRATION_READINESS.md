# AI.2B.5 — DEVELOPMENT database migration readiness

**Readiness: blocked; remote schema remains unchanged.**

The configured hostname reference matches the owner-approved DEVELOPMENT project reference and Supabase API URL. Strict TLS verification remains configured (`rejectUnauthorized: true`) with no `NODE_TLS_REJECT_UNAUTHORIZED` override. The direct endpoint resolves an IPv6 record but no IPv4 answer in this environment; TCP to IPv6 port 5432 fails. The previous TypeORM status attempt failed before connecting, and the current TCP result still prevents a fresh read-only status query. A new PostgreSQL version/schema/history check and current `legal_source_chunk` existence check therefore remain outstanding. Prior reports of PostgreSQL 17.12, no app relations/history, and no installed vector are historical observations only.

The migration chain and vector design were rehearsed successfully on the separate PostgreSQL 17.12 test instance. This does not reconcile the remote TypeORM history or prove the remote baseline migrations are pending. No remote backup artifact was produced, no remote migration was run, and no extension/table/role/privilege was changed on DEVELOPMENT. API-exposed schema configuration and current effective privileges were not freshly inspected.

Before any remote migration, establish Dashboard-confirmed connection parameters and network reachability, rerun identity/TLS/version/schema/table/history preflight, confirm the nine migration assumptions and source-table dependency, inspect exposed schemas and role privileges, and produce/verify an authorized backup and recovery path. Apply only through the controlled TypeORM release command after those checks pass. Do not use the local test results as remote approval or deployment evidence.
