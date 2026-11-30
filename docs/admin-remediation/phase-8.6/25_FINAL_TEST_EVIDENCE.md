# Phase 8.6.7 - Test evidence

All commands were run from the named package directory on 2026-11-28. Results below are from this audit run unless explicitly labeled prior evidence. Frontend unit tests were repeated with two workers after the first parallel run experienced unrelated timeouts; the repeat isolated one deterministic translation-coverage failure.

## Frontend

| Command | Result | Notes |
|---|---|---|
| `npm.cmd test -- --maxWorkers=2` | FAIL: 36 files pass, 1 fails; 222 tests pass, 1 fails (223 total) | `src/lib/i18n.coverage.test.js` reports missing Haitian Creole translations. The initial default-worker run under parallel load had 219 pass / 4 fail, including timeouts; this is superseded by the bounded-worker repeat. |
| `npm.cmd run test:e2e` | FAIL: 51 passed, 8 failed, 5 skipped (64 total) | The four failed admin scenarios (users list/search, API error/retry, training unavailable, deployment unavailable) repeat on desktop/mobile. No Supabase browser session is available; missing-session preflight rejects admin requests before `fetch`. The 5 skips are configured backend-integration scenarios. This suite is not real Auth E2E. |
| `npm.cmd run build` | PASS | Vite production build completed. |
| `npm.cmd run lint` | PASS with warnings | Warnings include unused variables and duplicate Haitian Creole dictionary keys; no lint error exit. |

## Backend

| Command | Result | Notes |
|---|---|---|
| `npm.cmd test -- --runInBand` | PASS: 33 suites, 166 tests | Jest unit/controller/service tests. Admin/Auth fixtures are mocked except database suite below. |
| `npm.cmd run test:e2e:isolated` | PASS: 6 suites, 28 tests | Disposable PostgreSQL 18.7 cluster, real Nest HTTP + PostgreSQL persistence/migration/RLS tests. AuthService overridden with test principals. Cluster stopped and removed. |
| `npm.cmd run build` | PASS | Nest TypeScript build completed. |
| `npm.cmd run lint` | PASS with warnings | Existing unused imports, non-null assertions and unbound-method warnings; command exited successfully. |

## Database and Supabase

The isolated run applied and verified 9/9 migrations, checked 10 application tables, 11 RLS tables, 87 required columns, 16 indexes, 11 primary keys, 9 foreign keys, 4 unique constraints and 4 check constraints. `uuid-ossp` and generated full-text search passed. Role-level checks denied `anon` and `authenticated`; the test connection was privileged `postgres` with `BYPASSRLS`.

Supabase real login, claims, AAL transition, Auth resource access, deployed PostgreSQL/RLS, staging, and production were NOT RUN / NON VERIFIED. The local Supabase CLI/runtime was not available and no remote test project was authorized. The prepared preflight tests in Phase 8.6.6B only validate local configuration shape; they do not authenticate.

## Reproduction

From `backend/`: `npm.cmd test -- --runInBand`, `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run test:e2e:isolated`.

From `frontend/`: `npm.cmd test -- --maxWorkers=2`, `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run test:e2e`.

Never replace the isolated runner's safeguards with an unknown or remote database URL. No production or staging migration was run.
