# Security remediation record (2026-11-23)

## Verified controls

- Removed public `/db-check` and confirmed it returns 404.
- Removed random worker completion and fabricated analysis output. Case analysis checks dossier ownership and then returns 503 without creating a row when the real processor is unavailable.
- Replaced the production intake simulator binding with `UnavailableAIProvider`; the simulated class remains directly usable in tests only.
- Scoped analysis idempotency by owner, case and key. The database enforces owner+case pairing with a composite FK and unique key scope; concurrency and cross-user cases passed in PostgreSQL E2E.
- Added `legal_analysis` and `legal_action_step` with status checks, FKs, indexes, RLS and revoked direct `anon`/`authenticated` access. Verified direct SELECT under those roles is denied.
- Supabase Auth remains the active token validator (`auth.getUser`). Malformed and rejected token paths are unit tested. No live Supabase token was used.
- Public search/article endpoints filter real SQL results to verified sources currently in force; PostgreSQL fixtures for pending, future-effective, expired, repealed and rejected states were excluded.
- Runtime and migration database clients share the TLS policy. Remote connections require trusted TLS; explicit plaintext is allowed only for non-production loopback tests.
- Public `/api/v1/answers` validates JSON and returns a structured 503 while the AI Engine is absent/unconfigured. A separate optional private HTTP adapter is available; the public route remains distinct from the AI service endpoint.

## Database role caveat

The isolated validation used PostgreSQL role `postgres` (superuser, `BYPASSRLS`). It could access the tables despite RLS, so NestJS owner checks remain necessary and passed the inter-user tests. Do not use a superuser for production application traffic; provision a least-privilege server role and verify its grants/policies separately. `anon` and `authenticated` had no table SELECT grant.

## Remaining limits

- No production database or credentials were read or used. Live Supabase issuer/expiry behavior and TLS verification against a remote certificate chain were not exercised.
- Frontend chat sends multipart when files are attached; Backend returns 400 and does not support file uploads yet.
- AI-dependent features remain unavailable (503) until a real AI Engine is deployed and configured; no AI Engine implementation is present in the workspace.

## Test evidence

Backend build passed; 22 unit suites / 97 tests and 5 DB E2E suites / 22 tests passed. Mocked public E2E passed 5/5. Seven migrations applied; latest migration rollback/reapply succeeded and a rerun reported no pending migrations. Frontend build and 193 unit tests passed; E2E passed 55 with 1 existing skip. See `TEST_REPORT.md`.
