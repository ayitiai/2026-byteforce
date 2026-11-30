# AI.2B.5 — Acceptance report

**Local isolation and real E5 acceptance passed. Remote DEVELOPMENT migration readiness remains blocked, so the broader AI.2B.4 deployment objective is not complete.**

| Requirement | Result |
|---|---|
| Authorized project identity | Configured database host reference matches the approved reference and Supabase API URL. Dashboard connection settings were unavailable. |
| Remote DNS/TCP | IPv6 DNS answer present, no IPv4 answer; TCP 5432 failed. No automatic endpoint/DNS changes. |
| Remote TLS | Strict verification remains configured; no fresh handshake due TCP failure. |
| Isolated PostgreSQL | Dedicated loopback Docker PostgreSQL 17.12, pgvector image 0.8.7, tmpfs-only database directory, no persistent volume. |
| `TEST_DATABASE_URL` | Set in gitignored `backend/.env.test`; harness uses no fallback and pins child `DATABASE_URL` to the validated test target. |
| Local TypeORM migrations | Nine baseline migrations and the vector migration applied to the empty local test database; all ten verified. |
| pgvector storage | Installed locally in `extensions`; `extensions.vector(384)` column, FK, constraints, RLS and indexes verified. |
| Real E5 persistence | Three cached-revision E5 passage vectors (ht/fr/en) inserted, checked, cosine-searched and retrieved on a separate connection. |
| Focused vector E2E | 5 passed. |
| Full backend database E2E | 7 suites passed; 32 passed, one opt-in model test skipped in this general run. The focused run separately enabled and passed the real-model case. |
| DEVELOPMENT migrations | None applied. Remote history, source table, and backup remain unverified due TCP failure. |
| Roles/privileges changed remotely | None. Test-only NOLOGIN fixture roles were created only in the isolated throwaway cluster. |

`npm.cmd run build` passed. `npm.cmd run lint` exited successfully with existing warnings in unrelated files. `npm.cmd run test:e2e:db:verify` passed. No real legal document was indexed and no model download occurred. The local container remains running for the isolated tests; its database is on tmpfs, while its connection URL stays in the ignored `.env.test` file.
