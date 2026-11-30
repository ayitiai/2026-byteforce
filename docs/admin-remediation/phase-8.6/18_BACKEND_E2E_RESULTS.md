# Phase 8.6.6 - Backend E2E results

## Execution

Command from `backend/`:

```powershell
npm.cmd run test:e2e:isolated
```

Result: **6 suites passed, 28 tests passed** on a temporary PostgreSQL 18.7 cluster bound to `127.0.0.1`. The runner created a randomly named database, applied 9 migrations, verified tables and constraints, then stopped and removed its temporary cluster. The machine PostgreSQL service was not used.

Verification found 10 expected tables, RLS on 11 tables, 87 required columns, 16 indexes, 11 primary keys, 9 foreign keys, 4 unique constraints and 4 CHECK constraints. RLS checks passed. Roles `anon` and `authenticated` had no table privileges. The backend test connection was owner `postgres`, superuser with `BYPASSRLS`; this does not prove the deployed application account has least privilege.

## Coverage

- Nest HTTP controllers, DTOs, guards, roles, permissions and error cases.
- Real PostgreSQL reads/writes for admin metrics, persisted activity, audit, users/status and pagination.
- Unauthenticated request (401), standard user (403), missing permission (403), and AAL1 on protected routes (403); authorized AAL2 test principal (200). Invalid status/pagination return 400.
- Direct database RLS checks against the isolated instance.

The suite replaces `AuthService` with controlled test identities (`admin-aal1`, `admin-aal2`, member). This tests Nest guards and HTTP with test principals, not Supabase JWT signature/revocation, real signup, provider TOTP MFA, or hosted role metadata.

## Evidence categories

| Level | Result | Evidence |
|---|---|---|
| Mocked unit tests | Separate targeted suites | Mocked services/guards; not counted in 28 |
| Nest + PostgreSQL E2E | Pass, 6 suites / 28 tests | Temporary cluster, Supertest HTTP, persisted rows |
| Browser + mocked admin API | Partial; see report 17 | Admin browser has no Supabase session and does not reach REST mocks |
| Browser + real Nest + PostgreSQL | Not run | No long-running Nest test server was connected to Playwright |
| Real Supabase Auth | Blocked | No local Supabase runtime or authorized test project/account |

Prior detailed database results remain in `30_ADMIN_POSTGRES_E2E_RESULTS.md`. No real token or secret was stored in traces or reports.
