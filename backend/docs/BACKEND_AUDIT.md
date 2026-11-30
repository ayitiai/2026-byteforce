# Backend architecture and runtime audit

Audit date: 2026-11-23. The backend is NestJS/TypeScript with TypeORM and PostgreSQL. Existing modules were preserved.

## Architecture

- `AppModule` composes auth, users, legal cases, legal sources, analyses and the public API. A real E2E bootstrap initializes the complete module graph against PostgreSQL and resolves the guard, repository and case/analysis services.
- `LegalCaseController` no longer injects an unavailable worker or a provider outside its module. Case analysis checks ownership and returns 503 while the real AI engine is absent; it creates no analysis row.
- Supabase Auth is the active token validator through `auth.getUser`. JWT service/strategy files are not active module providers and custom JWT secrets are not required at startup.
- Intake injects `UnavailableAIProvider`; the simulated provider is only directly instantiated by unit tests. No fake analysis completion remains.
- The public API has five routes: analyze, search, article, explain and answers. Analysis/explanation/answers return structured 503. Search and article return only verified and currently effective sources. Public and internal `/answers` contracts remain separate.

## Persistence and security

- Runtime and migration TypeORM config use `synchronize: false` and the same PostgreSQL TLS policy.
- Seven migrations cover the current schema, including analysis and action-step persistence, status constraints, indexes, RLS/revokes, owner+case composite integrity and idempotency uniqueness.
- A disposable PostgreSQL 18.7 loopback cluster applied all seven migrations, passed latest migration rollback/reapply and reported no pending migrations on rerun. Search/article SQL and analysis/action-step persistence were tested against PostgreSQL.
- The test database role was `postgres` (superuser, bypasses RLS). Direct `anon` and `authenticated` table reads were denied. NestJS owner checks were exercised across two users. Production should use a least-privilege server role and explicit application authorization; no production role or DB was accessed.
- Public `/db-check` is removed. TLS rejects untrusted remote certificates by default; plaintext is allowed only for explicit non-production loopback.

## Integration and remaining limits

- Browser tests used the actual Vite frontend and the local Nest server with CORS enabled. Search, article lookup and structured AI-unavailable errors passed on desktop and mobile.
- Frontend chat sends multipart when files are attached; the Backend currently responds 400 and has no file upload processing.
- No AI Engine, live Supabase token exchange, production PostgreSQL role, remote TLS certificate chain or production deployment was tested.
- See `TEST_REPORT.md`, `FRONTEND_BACKEND_COMPATIBILITY.md` and `SECURITY_REMEDIATION.md` for exact results and remaining work.

## Verification summary

Backend: build passed, 97 unit tests passed, 22 PostgreSQL E2E tests passed, 5 mocked API E2E tests passed. Frontend: build passed, 193 unit tests passed, E2E 55 passed / 1 skipped, including the real browser API test. Lint exits 0 with legacy warnings. The backend can be considered ready for local integration of the future AI Engine; AI-dependent product functionality is not yet available.
