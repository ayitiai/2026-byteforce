# AI.2B — PostgreSQL read-only preflight

**Date:** 2026-11-29  
**Decision:** **D — project identity is unconfirmed.**  
**Scope:** live PostgreSQL catalog metadata only; no application rows were queried.

## Safety and connection

The read-only inspector checked the configured CA file exists and is readable, and confirmed the TypeORM data source loads that CA. `rejectUnauthorized` is `true` in both the helper and the instantiated TypeORM source. Neither `backend/.env` nor the inspector process had `NODE_TLS_REJECT_UNAUTHORIZED=0`; the verification process also explicitly removed that variable before launch. The server reported `transaction_read_only=on` after `BEGIN READ ONLY`; the inspection ended with `ROLLBACK`.

A real PostgreSQL connection succeeded over TLS with certificate verification enabled. No `SELF_SIGNED_CERT_IN_CHAIN` error persisted, so no TLS interception investigation was indicated by this successful connection. This does not independently prove the network path contains no proxy.

## Identity

| Field | Observed |
|---|---|
| PostgreSQL version | 17.12, 64-bit, aarch64 |
| Database | `postgres` |
| Current/session role | `postgres` |
| Current schema | `public` |
| Project ref parsed from configured database URL | `mngoianmkooynrnaoawc` |
| Project ref parsed from configured Supabase URL | `mngoianmkooynrnaoawc` (matches database URL) |
| Repository Supabase project ID | `juripredict-e2e-local` (local E2E configuration) |
| Authorized hosted project ref recorded in repository | None found |
| Identity verdict | **UNCONFIRMED** — configured remote ref cannot be matched to an authorized hosted ref in repository context |

The project ref above is an identifier, not a hostname or credential. The full host, URL, and secrets are intentionally omitted. Successful authentication proves reachability, not that this is the intended project.

## Catalog inventory

Eight non-system schemas were present: `auth`, `extensions`, `graphql`, `graphql_public`, `public`, `realtime`, `storage`, and `vault`. This inventory reads names and catalog properties only; it does not read data rows from Supabase-managed schemas.

| Schema | Relations | Indexes | Functions | Triggers | Notes |
|---|---:|---:|---:|---:|---|
| `auth` | 28 (27 tables, 1 sequence) | 112 | 4 | 0 | Supabase-managed Auth |
| `extensions` | 2 views | 0 | 55 | 0 | extension objects |
| `graphql` | 0 | 0 | 0 | 0 | Supabase-managed |
| `graphql_public` | 0 | 0 | 1 | 0 | Supabase-managed |
| `public` | **0** | **0** | 0 | 0 | No application relations |
| `realtime` | 4 (2 tables, 1 partitioned table, 1 sequence) | 6 | 19 | 1 | Supabase-managed Realtime |
| `storage` | 10 tables | 27 | 24 | 11 | Supabase-managed Storage |
| `vault` | 2 (1 table, 1 view) | 2 | 5 | 0 | Supabase-managed Vault |

There are 46 non-system relations and 147 indexes in the inspected schemas. Application schemas and application rows are absent from this report. Three Storage and two Vault functions are marked `SECURITY DEFINER`; these belong to Supabase-managed schemas, not the application schema.

Installed extensions observed: `pg_stat_statements` 1.11, `pgcrypto` 1.3, `plpgsql` 1.0, `supabase_vault` 0.3.2, and `uuid-ossp` 1.1. `vector` is available in the server's extension catalog but is **not installed**; no `vector` type exists in the database.

## RLS and access

The `pg_policies` catalog returned **zero policies** across inspected non-system schemas. Several Supabase-owned relations have RLS enabled; none of the inspected relations has `FORCE ROW LEVEL SECURITY`. No application table exists on which to validate application RLS. Static review of current application migrations also found no `CREATE POLICY` or `FORCE ROW LEVEL SECURITY` statement. Existing application migrations enable RLS and revoke access, resulting in deny-by-default behavior unless a suitable backend role bypasses RLS.

The connected `postgres` role is not PostgreSQL `SUPERUSER`, but has `CREATEDB`, `CREATEROLE`, replication, and `BYPASSRLS`. It has `USAGE` and `CREATE` on `extensions`, and `USAGE` on `public`; `CREATE` on `public` is through `pg_database_owner`. No `public` table or sequence grants exist because there are no such objects. The role is materially more privileged than a runtime application role should be.

Observed role flags: `service_role` has `BYPASSRLS`; `anon` and `authenticated` do not. `supabase_admin` is a superuser. No role or grant was changed.

## Migration registries

The application's TypeORM registry `public.migrations` is absent. Supabase-managed `auth.schema_migrations` and `realtime.schema_migrations` exist, but are subsystem histories and are unrelated to this repository's TypeORM migrations. `storage.migrations` exists with no entries readable by this connection. The separate Supabase CLI registry `supabase_migrations.schema_migrations` was not found. See [10_MIGRATION_RECONCILIATION.md](10_MIGRATION_RECONCILIATION.md).

## Limits and conclusion

Verified: strict TLS configuration, successful real PostgreSQL connection, server/database/session identity, extension availability, role attributes, grants, relation metadata, RLS-policy metadata, and migration registry presence. Not established: whether the connected hosted project is the intended/authorized environment, whether the application migrations ran elsewhere, effective grants through every possible inherited role/path, network-path proxy absence, or any application data contents. No application data was queried. No schema or data mutation was attempted.

**Verdict D applies:** do not treat this as the approved application database until its hosted project reference is recorded and independently matched. The findings are a preflight report, not migration authorization.
