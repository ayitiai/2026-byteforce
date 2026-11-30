# Integration guide

## Local setup

1. Install dependencies in `backend/` with `npm ci`.
2. Copy `.env.example` to `.env` and set valid local/development credentials. Never put server secrets in `VITE_*` variables.
3. Apply reviewed migrations to a dedicated local database with the TypeORM migration command. Existing legal sources default to `pending`; explicitly verify trusted records before public search will return them. Phase 3 applied all seven migrations to a fresh disposable local cluster, verified a no-op rerun and tested rollback/reapply of the latest migration.
4. Start Nest with `npm run start:dev`. Swagger is available at `/api-docs` outside production.
5. In `frontend/.env.local`, set `VITE_API_BASE_URL=http://localhost:3000` and `VITE_USE_MOCKS=false` for real API calls. Restart Vite after changing environment variables.

The frontend already centralizes requests in `src/services/http.js` and keeps its mocks. Keep that boundary; do not call Supabase or the AI Engine from UI components. Configure backend `CORS_ORIGINS` to exact comma-separated frontend origins. Bearer auth does not require cookie credentials.

Corpus search/article reads require the existing migrations and validated corpus records. The public analysis, explanation and answer routes use an injectable adapter. Without both `AI_ENGINE_BASE_URL` and `AI_ENGINE_SERVICE_TOKEN`, they intentionally return 503. The included HTTP adapter is transport only; no AI Engine service was found or tested. Do not interpret `/api/v1/answers` as an analysis result.

## Backend E2E modes

- `npm run test:e2e:mock` exercises the public HTTP API with mocked corpus repositories. It never imports `AppModule`, loads `.env`, or connects to PostgreSQL/Supabase; no JWT secret is needed for these public routes.
- `npm run test:e2e` includes existing database-writing E2E tests. It refuses to start without `TEST_DATABASE_URL` for loopback PostgreSQL and a database name ending `_test`. Use a dedicated local database, apply reviewed migrations to it, and supply the URL in the process environment or ignored `.env.test`. Never point it at Supabase or production.

## Phase 3 verified local setup

The complete migration chain and `AppModule` were validated on an isolated PostgreSQL 18.7 cluster bound to loopback. The full results, role/RLS observations, persistence and browser contract are in `TEST_REPORT.md`. Do not substitute a hosted or production database for this test configuration.

The Frontend sends `multipart/form-data` to `/api/v1/answers` when a conversation includes files. The Backend currently accepts JSON only; the observed multipart response is 400. Keep file upload disabled or handle this error explicitly until a file DTO, limits, storage policy and parser are implemented.

Authentication uses Supabase Auth access tokens verified through `auth.getUser`. For PostgreSQL, `DB_SSL=false` is honored only for explicit non-production loopback hosts. Remote TLS always verifies the certificate; `DB_SSL_CA_PATH` supplies a trusted CA when needed. Public `/answers` accepts JSON only. Multipart file uploads remain unsupported and must not be enabled until private storage, file validation and authorization are implemented.
