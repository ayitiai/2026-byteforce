# Environment setup

Nest loads `.env` (or `.env.test` when `NODE_ENV=test`). Do not use production credentials in local tests or print `.env` values.

| Variable | Purpose |
|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Supabase Auth client; the Backend verifies user access tokens with `auth.getUser`. |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` | TypeORM PostgreSQL connection. |
| `DB_SSL` | Set `false` only for explicit non-production loopback PostgreSQL. |
| `DB_SSL_CA_PATH` | Optional trusted CA file for remote PostgreSQL; remote TLS always verifies certificates. |
| `CORS_ORIGINS` | Comma-separated exact browser origins. |
| `CORS_ORIGIN` | Legacy single-origin fallback. |
| `PORT` | HTTP port; default 3000. |
| `OBSERVE_APP_KEY`, `OBSERVE_APP_SECRET` | Optional telemetry; disabled in test mode. |

Custom `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` are not required by the active Supabase Auth path. Both runtime and migration datasources share the same TLS policy. `synchronize` remains disabled; use reviewed migrations.

Database-writing E2E tests ignore `.env` and require `TEST_DATABASE_URL` for a loopback host and database name ending `_test`. The observed Phase 3 run used a new PostgreSQL 18.7 cluster on loopback port 55432 and `juripredict_backend_test`; it did not use the existing service, Docker, Supabase or production secrets. `npm run test:e2e:mock` needs no database. Exact commands/results are in `TEST_REPORT.md`.

Frontend settings use `VITE_API_BASE_URL` (legacy `VITE_API_URL` is accepted) for the Backend origin. `VITE_USE_MOCKS=true` remains available for local development; mocks are not enabled in production.
