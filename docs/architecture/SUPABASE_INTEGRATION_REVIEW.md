# Supabase Integration Review — JuriPredict

**Date:** 2026-12-01 · **Branch:** `feat/jury-demo-stabilization` · **Scope:** read-only inspection.

**Method.** This review is based on repository code, migrations, local environment files and the existing read-only catalog report.
- Environment files were read only to classify values: JWT role claim, project match and host type. No value is reproduced here.
- The existing catalog report is `backend/docs/POSTGRES_READ_ONLY_CONNECTION_REPORT.md`, dated 2026-11-29, produced with `BEGIN READ ONLY` … `ROLLBACK`.
- The remote database was **not** queried for this review.
- No migration, setting or credential was changed.

## 1. Current architecture

```mermaid
flowchart LR
    FE[React frontend] -- "Supabase Auth (anon key, PKCE)" --> SA[(Supabase Auth)]
    FE -- "Bearer user JWT" --> API[NestJS public API]
    API -- "getUser + getClaims (anon key)" --> SA
    API -- "TypeORM, TLS verified, role postgres" --> SDB[(Supabase Postgres<br/>public schema)]
    API -- "Bearer service token" --> AI[FastAPI AI engine, private]
    AI -- "asyncpg, read-only session<br/>loopback *_test DB only" --> LDB[(Local Docker Postgres<br/>juripredict_demo_test)]
```

- **One Supabase project** is used. The frontend `VITE_SUPABASE_URL` and the backend `SUPABASE_URL` resolve to the same project ref.
- **Backend database user:** it connects through the Supabase pooler (session port 5432) as `postgres.<same ref>`.
- **`supabase/config.toml`** (`project_id = "juripredict-e2e-local"`) configures the local Supabase CLI stack for end-to-end tests only. It is not a second hosted project.
- **Demo setup:** the hackathon demo runs entirely on a local Docker PostgreSQL. NestJS is pointed at it by `demo/start-backend.sh`. Supabase is used only for authentication.

## 2. Supabase usage by component

| Component | Supabase feature | Key / credential | Data access |
|---|---|---|---|
| Frontend (`frontend/src/services/auth.js`) | Auth: email/password, Google, GitHub OAuth (PKCE), MFA TOTP (`mfa.enroll`, `getAuthenticatorAssuranceLevel`) | `anon` key (JWT role claim verified: `anon`) | **None.** No `.from()`, `.rpc()`, Storage or Realtime calls. All data goes through NestJS. |
| NestJS (`backend/src/supabase`, `modules/auth`, `common/guard/auth.guard.ts`) | Auth: token validation (`getUser` plus `getClaims` signature/expiry check, `sub` match), roles from `app_metadata` only, AAL for admin MFA | `anon` key (role claim verified: `anon`) | PostgreSQL via TypeORM (`DATABASE_URL`) with strict TLS (`rejectUnauthorized: true`, project CA file) |
| AI engine (`ai-engine/app/retrieval/postgres.py`, `app/demo/retrieval.py`) | None | No Supabase key | asyncpg with `default_transaction_read_only=on`. **Hard-restricted to a loopback host and a `*_test` database**, so it cannot reach Supabase today. |

- **Service-role keys:** none are referenced in frontend, backend or AI engine source or env files.
- **TLS bypass:** `NODE_TLS_REJECT_UNAUTHORIZED` is unset in the inspected shell and absent from env files.

## 3. Database access paths

| Path | Today | Notes |
|---|---|---|
| Browser → PostgREST / Data API | Blocked | All app tables: RLS enabled and `REVOKE ALL … FROM PUBLIC, anon, authenticated` (migrations `SecurePublicSchemaRLS`, `EnforceBackendOnlyDataAccess`, `LegalChunkEmbeddings`) |
| NestJS → Supabase Postgres | TypeORM as `postgres` | Legal sources, chunks, embeddings (`LegalChunkEmbeddingRepository` reads and writes `public.legal_chunk_embeddings`), cases, analyses, admin audit |
| NestJS → AI engine | HTTP, service token, host and port allow-list | `/internal/v1/answers`, `/internal/v1/retrieve`, `/internal/v1/transcribe` |
| AI engine → database | Local `*_test` database only, read-only session | Reads `legal_source`, `legal_source_chunk`, `legal_chunk_embeddings` (`public`), or the separate `demo` schema in demo mode |

**State of the hosted database** (catalog report of 2026-11-29; no migration has been run since, according to repository history and project audits):
- PostgreSQL 17.12;
- `public` schema contains **0 tables**: the 10 TypeORM migrations are not applied, and `public.migrations` is absent;
- `vector` is **available but not installed**.

## 4. Security and RLS observations

1. **Correct deny-by-default model.**
   - RLS is enabled with no policies, and the Supabase API roles have no grants. The Data API therefore cannot read or write application data, even with a valid user JWT.
   - Authorization is enforced in NestJS: `AuthGuard`, roles from `app_metadata`, AAL2 for admin.
   - This matches the target architecture. Note: the migrations' `down()` methods re-grant `anon`/`authenticated` and must not be run (`docs/admin-backend-audit/07_SUPABASE_RLS_AUDIT.md`).
2. **NestJS uses the `postgres` role, which has `BYPASSRLS`, `CREATEROLE` and `CREATEDB`.**
   - RLS therefore gives no protection against a flaw in the backend.
   - This is acceptable for a trusted server-side layer, but it is not least privilege.
   - A dedicated application role is a pre-production recommendation, not a blocker for a single project.
3. **The AI engine has no path to production data.**
   - Its loopback/`*_test` guard is a deliberate safety control.
   - Its asyncpg pool has **no TLS configuration**, so it could not connect to Supabase with verified TLS without a code change.
4. **pgvector placement.** Migration `LegalChunkEmbeddings` installs `vector` in the `extensions` schema (Supabase convention) and refuses to proceed if it exists elsewhere. Good.
5. **Embeddings in `public`.** The table is in the API-exposed schema, but grants are revoked and RLS is on. Moving RAG tables to a non-exposed schema would be defense in depth; it is optional.
6. **Weak credential observed.**
   - The local `backend/.env` database password is short and dictionary-like.
   - It was displayed in a local tool output during this inspection (not reproduced here).
   - Recommended: rotate it in the Supabase dashboard and update `backend/.env` (owner action).
   - The file is git-ignored and has never been committed.
7. **Role management has no server path.**
   - Admin roles are read from `app_metadata`, which only a service-role call or the dashboard can write.
   - No `auth.admin` usage exists in NestJS, so assignment is a manual dashboard step today.
   - If automated later, the service-role key belongs **only** in NestJS, behind admin RBAC and AAL2, never in the frontend or AI engine.

## 5. Is a single Supabase project sufficient?

**Yes.** The single project already provides everything required:
- Auth, including OAuth and MFA;
- PostgreSQL 17 with `vector` available;
- schema- and role-level isolation.

Separation between components is achieved with **database roles and grants**, not separate projects:
- the browser has no data access;
- NestJS is the business layer;
- the AI engine gets a narrow read-only role.

A second project would duplicate Auth users and complicate JWT validation without a security gain.

## 6. Recommended AI engine connection strategy

**Recommended (preserves the existing design, in which the AI engine performs retrieval):** direct, read-only, least-privilege access to the RAG tables only.

| Element | Recommendation |
|---|---|
| Role | Dedicated login role, e.g. `juripredict_rag_reader`: `NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE`, and a strong generated password |
| Grants | `USAGE` on `public` and `extensions`. `SELECT` only on `legal_source`, `legal_source_chunk`, `legal_chunk_embeddings`. Nothing else. |
| RLS | `SELECT` policies `TO juripredict_rag_reader` on those three tables. Preferably restricted to sources whose verification status allows retrieval, mirroring `retrieval-eligibility.service.ts`. Without a policy, the role sees no rows, because RLS is on. |
| Session | Keep `default_transaction_read_only=on`; optionally also `ALTER ROLE … SET default_transaction_read_only = on`, and a statement timeout |
| Connection | Supabase pooler with **verified TLS**: an `ssl.SSLContext` loading the project CA, hostname checked. Session port 5432, or transaction port 6543 with `statement_cache_size=0` for asyncpg. |
| Code change | Replace the loopback/`*_test` guard with an explicit allow-list: loopback for tests, plus the configured Supabase pooler host only when TLS is configured. Fail closed otherwise. |
| Secrets | `AI_ENGINE_DATABASE_URL` stays in the AI engine's server environment only. No Supabase API key of any kind. |
| Network | The AI engine stays private: no public ingress, reachable only from NestJS. |

**Alternative (zero database credentials in the AI engine):**
1. NestJS runs the hybrid search itself; it already reads `legal_chunk_embeddings`.
2. The AI engine only embeds the query and generates from passages sent by NestJS.

This is cleaner for credential scope, but it moves the retrieval logic (RRF, explicit-article pinning, eligibility) across services. That is a redesign, so it is not recommended before the AI.3F decisions.

## 7. Blockers

| # | Blocker | Owner / authorization needed |
|---|---|---|
| B-1 | The 10 TypeORM migrations are not applied to the hosted database (0 tables) | Project owner: explicit authorization to run remote migrations |
| B-2 | `vector` is not installed remotely (done by migration `1794879000000`) | Same as B-1 |
| B-3 | No read-only RAG role, grants or RLS policies exist | New migration to write and review; same authorization |
| B-4 | AI engine refuses non-loopback databases and has no TLS support in asyncpg | Code change (AI engine owner) |
| B-5 | Corpus governance: AI.3F is `AI_3F_BLOCKED_APPROVAL`; the demo corpus lives in the separate local `demo` schema and is unverified | Governance decisions and R-JUR review before loading any corpus into the hosted `public` tables |
| B-6 | NestJS connects as `postgres` (`BYPASSRLS`) | Recommended before production, not blocking |
| B-7 | Weak database password in local `backend/.env` | Owner: rotate it |

## 8. Final recommendation

1. **Keep the single existing Supabase project** for Auth and PostgreSQL. Do not create another project.
2. **Keep the current boundaries unchanged:**
   - frontend: Auth only, with the `anon` key;
   - NestJS: the only public API and business access layer;
   - Data API: closed by RLS and revoked grants.
3. **For the hackathon:** change nothing. The demo's local Docker database plus Supabase Auth is the working, isolated setup.
4. **After the hackathon, in this order:**
   1. rotate the database password (B-7);
   2. obtain authorization to apply the reviewed migrations (B-1, B-2);
   3. add a migration for `juripredict_rag_reader` with read-only grants and eligibility-scoped RLS policies (B-3);
   4. add a TLS-verified, allow-listed connection mode to the AI engine (B-4);
   5. load a corpus only after AI.3F approval (B-5);
   6. introduce a dedicated NestJS application role (B-6).
5. **Service-role key:** none is needed today. If role administration is automated, confine it to NestJS behind admin RBAC and AAL2.

To refresh the hosted database facts without writing: `backend/scripts/verify-postgres-readonly.mjs` (read-only transaction), with `NODE_TLS_REJECT_UNAUTHORIZED` unset.

## 9. Addendum — remote migrations applied (2026-12-01)

**Authorization.** The project owner explicitly authorized applying the migrations. The database password had been rotated beforehand (B-7 closed).

**Pre-checks (read-only).** These facts differed from the 2026-11-29 report:
- `vector` 0.8.2 was already installed, but in schema **`public`**. Migration `1794879000000` refuses that location.
- `public.migrations` existed and was empty. RLS was off, and `anon`/`authenticated` had full grants on it (Supabase default privileges).
- No column or object depended on `vector`, and the extension is relocatable.

**Actions** (strict TLS, `NODE_TLS_REJECT_UNAUTHORIZED` unset):
1. `ALTER EXTENSION vector SET SCHEMA extensions`, in its own transaction, after an owner decision.
2. `typeorm migration:run -t all -d dist/database/data-source.js`: the 10 migrations ran in one transaction.

**Verified afterwards (read-only):**
- All 10 migrations are recorded.
- `vector` 0.8.2 is in `extensions`.
- The 12 `public` tables have RLS enabled and no policies.
- **No** table grants remain for `anon`, `authenticated` or `PUBLIC`.
- All tables are empty: no corpus loaded, no roles seeded.

**Blockers:** B-1 and B-2 are **closed**. B-3 to B-6 remain open.

**Residual findings (not changed; follow-up migration recommended):**
- `anon`/`authenticated` keep `USAGE` on sequence `public.migrations_id_seq`, created before the revocations. Low risk (no Data API path to it), but it should be revoked.
- **Supabase default privileges grant `anon`/`authenticated` full rights on every *new* table, sequence and function in `public`.** Every future migration must therefore revoke explicitly, as the current ones do for tables. Alternatively, a reviewed migration can `ALTER DEFAULT PRIVILEGES … REVOKE` for the `postgres` role in `public`.
- The migrations' `down()` methods re-grant API roles and must not be run.

**Follow-up migration prepared, not applied remotely:** `backend/src/migrations/1794880000000-RevokeResidualApiRoleGrants.ts`.
- **What it does:**
  - revokes all API-role (`PUBLIC`, `anon`, `authenticated`) rights on existing `public` sequences and functions;
  - revokes the schema-level default privileges for `anon`/`authenticated` on future tables, sequences and functions of the migration role;
  - leaves tables, rows, RLS and policies untouched;
  - its `down()` refuses to roll back.
- **Tested on the isolated local PostgreSQL 17 database**, after emulating Supabase's default privileges:
  - all 11 migrations applied;
  - no API-role grants on tables, sequences or functions;
  - a table and sequence created afterwards receive none;
  - a function created afterwards still receives `EXECUTE` for `PUBLIC` (global PostgreSQL default, documented in the migration);
  - schema verification passed with 0 errors;
  - backend unit tests: 211/211.
