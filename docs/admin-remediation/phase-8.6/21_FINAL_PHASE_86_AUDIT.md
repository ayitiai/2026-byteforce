# Phase 8.6.7 - Final administration integration audit

Audit date: 2026-11-28. Scope: repository sources, prior Phase 8 reports, current automated tests and an isolated PostgreSQL run. No remote Supabase, staging, production database, or secret values were accessed. No migration was run remotely.

## Verdict: C - PARTIALLY INTEGRATED

Six of 28 admin resources have read endpoints in the current Nest controller: users, corpora, legal sources, metrics, activity, and audit logs. The isolated HTTP/PostgreSQL suite covers all six resource families, with a mocked AuthService. Frontend-to-live-Supabase-to-Nest browser authentication remains unverified. The other 22 resources have no matching admin endpoint (one, sessions, belongs to the external Supabase Auth provider but its admin API contract is not integrated).

The project is not ready to claim full operational administration. The verdict is based on observed code and tests, not the older resource status CSVs, which were not updated after later backend additions.

## Scope counts and classification

- React Router mounts `/admin/*`; `frontend/src/admin/navigation.js` declares 37 child navigation entries, including hidden detail routes. They are navigation routes, not API operations.
- Seven admin feature API modules declare 28 `createResource` collections. The shared client exposes list, detail, create, update, delete, and action helpers; an available helper does not mean a page uses it.
- The Phase 8 inventory records 49 method/path shapes calculated from those page/helper conventions. They are templates, not 49 observed fetch calls or unique Nest handlers. The exact category breakdown is in `22_FINAL_ADMIN_API_MATRIX.csv`.
- Current admin HTTP surface: eight GET paths in `AdminController`. Current read endpoints are not admin mutation APIs.
- The old Phase 8 report also says 47 in one prompt, while its source inventory states 49. The 49 denominator is used because it has an explicit category calculation (27 collection GET + 4 detail GET + 2 metrics GET + 8 create/upload POST + 1 settings PATCH + 7 action POST). This version mismatch is recorded rather than silently changing the denominator.

## Current integration and function status

Available in code and included in the PostgreSQL-backed Nest test suite: `GET /users`, `/users/:id`, `/corpora`, `/legal-sources`, `/metrics/overview`, `/metrics/analytics`, `/activity`, `/audit-logs`. These use `AdminController` and `AdminService`; details, persistence, auth mode, and test evidence are in the matrix and supporting reports.

The admin feature status cross-check currently indicates six resources with server endpoints. Six of 28 resources (21.4%) have integration test evidence in the isolated backend HTTP/PostgreSQL suite. This is not browser E2E with a live identity provider. The phase 8.6.6 browser suite has 51 passed, 8 failed, 5 skipped; the eight failures are four admin scenarios repeated on desktop/mobile. The admin UI's API client stops before `fetch` when there is no Supabase session, so these failures do not prove server endpoint behavior.

Key unavailable resources include subscriptions, model registry/versions, training, experiments, deployments, evaluations, datasets, document storage/upload lifecycle, durable RAG runs, retrieval test contract, vector indexing, legal review decisions, conversations, feedback, service/telemetry monitoring, security events, access-policy projection, persisted settings, and integration health. Sessions require an approved Supabase Auth administration contract. `roles` and `permissions` pages are locally derived views, not role-management endpoints.

## Recalculated indicators

| Indicator | Result | Denominator and rule |
|---|---:|---|
| API operation endpoint coverage | 8/49 = 16.3% | Required method/path shapes from the Phase 8 inventory. Count a shape only if a matching Nest route exists. If the brief's alternate 47 denominator is retained, the same numerator is 8/47 = 17.0%; neither result changes the verdict. This measures route availability, not live auth or every UI flow. |
| Functional integration validation | 6/28 = 21.4% | Admin resources with a passing HTTP + isolated PostgreSQL integration test. AuthService is overridden in the suite; live Supabase is excluded. |
| Backend resource coverage | 6/27 = 22.2% | Backend-needed resources; exclude `sessions` because it is owned by the external Auth provider. Its contract is still not integrated, so it is not counted complete. Each of the six read resources has endpoint/service/data-source code; this does not imply full CRUD. |
| Migration application coverage | 9/9 = 100% in isolated local test only | Nine source migrations were applied and verified on the disposable PostgreSQL 18.7 cluster. Staging and production: 0/9 confirmed; status NON VERIFIED. |

These ratios intentionally do not count mock-only frontend checks, route declarations, unavailable endpoints, external provider assumptions, or the E2E scenarios whose requests never reach HTTP.

## Database and security summary

Nine TypeORM migrations are present and ordered by timestamp. The latest isolated run applied 9/9; verified 10 application tables, 11 RLS-protected tables including the migration table, 87 required columns, 16 indexes, 11 primary keys, 9 foreign keys, 4 unique and 4 check constraints, `uuid-ossp`, and generated full-text search. See `23_FINAL_DATABASE_STATUS.md`.

RLS is enabled on the 11 listed tables; the intended policy is backend-only access, so there are no permissive row policies and `PUBLIC`, `anon`, and `authenticated` table grants are revoked. Tests confirmed denials for `anon` and `authenticated`; the cluster connection was the `postgres` superuser/owner with `BYPASSRLS`. This proves client-role denial in that local cluster, not safety of the deployed backend DB role. Staging/production roles, grants, and schema are NON VERIFIED.

The admin controller applies Auth, roles, and permission guards at class scope. User PII list/detail and audit-log listing additionally require verified AAL2 via route-level `MfaGuard`. The guard was not removed globally: it is a per-route requirement; common auth/role/permission protection still applies across the controller. Backend security tests use controlled AuthService fixtures. Real Supabase claims, MFA enrollment/challenge, refresh, and logout were not tested.

## Test evidence (this audit run)

- Frontend: build PASS; lint PASS with warnings; unit tests 222 passed / 1 failed (missing Haitian Creole translations); Playwright 51 passed / 8 failed / 5 skipped.
- Backend: build PASS; lint PASS with warnings; unit tests 33 suites / 166 tests PASS; isolated PostgreSQL E2E 6 suites / 28 tests PASS.
- Supabase real Auth: NOT RUN; no local Supabase runtime or authorized remote test project was available.
- Migration and RLS checks: PASS in the disposable loopback PostgreSQL 18.7 run only; no remote migration.

Detailed output and limits: `25_FINAL_TEST_EVIDENCE.md`. Frontend test warnings/errors are recorded; no unrelated source changes were made during this audit.

## Production readiness actions

1. Provision and validate isolated staging, with a least-privileged runtime database role and reviewed grants; verify migrations and RLS as non-superuser roles.
2. Bring up local/test Supabase Auth or explicitly authorize a dedicated test project. Run genuine password login, verified claims, AAL1/AAL2, role/permission denials, and browser-to-Nest requests.
3. Implement and test missing resource contracts before describing them as operational. Keep provider-owned sessions and integration health tied to their approved external APIs.
4. Decide and document user status lifecycle semantics. The current code uses persisted `active | invited | suspended` status; `approved` is invalid. Search/pagination are implemented for reads; create/invite/suspend/restore/delete controls are not.
5. Fix missing Haitian Creole translations and review lint warnings.
6. Review production migrations with backup/restore and rollback plan; do not use destructive `down` paths as an audit shortcut.

No production data, migration, credential, commit, or push was changed by this audit.
