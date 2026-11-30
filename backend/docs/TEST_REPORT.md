# Test report

Date: 2026-11-23. Validation was run against a newly initialized, isolated PostgreSQL 18.7 cluster under `%TEMP%`, bound only to `127.0.0.1:55432`. It did not use Docker (the engine was unavailable), the existing Windows PostgreSQL service, Supabase, or `.env` production credentials. The test database is `juripredict_backend_test`; its local-only test role is `postgres`.

## Backend results

- `npm.cmd run build`: passed.
- `npm.cmd test -- --runInBand`: 22 suites, 97 tests passed.
- `npm.cmd run test:e2e:mock -- --runInBand`: 1 suite, 5 tests passed.
- `TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:55432/juripredict_backend_test npm.cmd run test:e2e -- --runInBand`: 5 suites, 22 tests passed. These tests initialize the complete `AppModule` against PostgreSQL and resolve the auth guard, case repository/service, and analysis service.
- `npm.cmd run lint`: exit 0; 12 existing warnings remain (unused imports, empty legacy DTO, class spread and related lint findings).

## PostgreSQL results

- All 7 migrations applied from an empty database. The latest owner/case integrity migration was reverted and reapplied on this disposable test database. A subsequent migration run reported `No migrations are pending`.
- The last migration was also applied after the prior six migrations with a pre-existing user, case and analysis row. All valid rows remained intact; an analysis pairing that user's case with a different existing user's ID was rejected by the new composite FK. A rerun again reported no pending migrations.
- Verified the analysis/action-step tables, foreign keys, composite owner+case integrity constraint, status checks, idempotency unique index and step-number unique constraint.
- Persisted cases, analyses and action steps. Five parallel duplicate calls returned one analysis for the same owner/case/key; the same key in another owner's case and in a second case owned by A created separate rows. Pairing A's owner ID with B's case was rejected by the composite foreign key. Invalid step duplicates and invalid analysis status were rejected.
- Confirmed RLS is enabled on source, chunk, analysis and action-step tables. `anon` and `authenticated` have no SELECT privileges; direct reads under either role returned `permission denied`. The test Backend role `postgres` is a superuser and bypasses RLS, so case ownership remains enforced in NestJS; the inter-user HTTP tests passed. Production should use a least-privilege server role and retain application authorization.
- PostgreSQL-backed HTTP search returned only the verified, currently effective source among pending, future-effective, expired, repealed and rejected fixtures. Article lookup returned 200 for the valid source and 404 for ineligible sources. Test fixtures were removed after validation; no analysis rows or test sources remain.

## Frontend and browser results

- Frontend `npm.cmd run build`: passed.
- Frontend `npm.cmd run test`: 33 files, 193 tests passed.
- Frontend `npm.cmd run test:e2e`: 55 passed, 3 skipped across desktop and mobile. In that full run, the Backend was stopped: the stopped-server chat error passed on desktop/mobile; the live-server-only test was skipped. One existing desktop-only test is skipped in the mobile project.
- The live-server-only browser test was also run separately on desktop/mobile against the actual Backend/DB. It passed CORS, non-empty/empty searches, eligible/ineligible article requests, structured analyze/answers 503, the multipart 400 response and the chat UI's visible 503.
- The Frontend sends multipart data when chat files are attached. The Backend currently returns 400 for that request; file upload support is not implemented.
- With the Backend stopped, the chat showed its network error on desktop/mobile. Existing Frontend mocks remain available and the existing mock-driven E2E tests passed.
- Both temporary PostgreSQL clusters were stopped and their newly created `%TEMP%` data directories removed after verification. The existing Windows PostgreSQL service was not modified.
- `git diff --check` in the Frontend working tree passed; Git printed line-ending normalization warnings for pre-existing dirty files. `backend/` is not inside a Git working tree, so Git diff checks cannot cover Backend files; a trailing-whitespace scan on edited Backend files found none.

## Readiness and unverified items

**Ready for local integration of the future AI Engine; not ready as a complete product or production deployment.** The full Nest graph, PostgreSQL persistence, idempotence, source filtering, RLS grants and browser-to-Backend CORS path have been exercised. AI-dependent routes intentionally return 503 because the AI Engine does not exist. Live Supabase token verification, production-role permissions, certificate validation against a TLS PostgreSQL server and deployment configuration were not tested. Multipart uploads currently receive 400.

## AI adapter follow-up (2026-11-24)

- Added an injectable HTTP transport for the documented private AI Engine routes. It sends JSON, a server-only bearer token and a request correlation ID; answer and analysis timeouts are bounded and configurable. It does not retry.
- The adapter is selected only when both `AI_ENGINE_BASE_URL` and `AI_ENGINE_SERVICE_TOKEN` are configured. In production, HTTPS is required. With no configuration, the existing unavailable provider and structured 503 remain active.
- Unit tests use mocked `fetch`; they do not prove a real AI service exists or that its contract/citations are compatible. No live AI Engine or legal answer was tested.
- `npm.cmd run build`: passed.
- `npm.cmd test -- --runInBand`: 23 suites, 107 tests passed.
- `npm.cmd run test:e2e:mock -- --runInBand`: 1 suite, 6 tests passed.
- `npm.cmd run lint`: exit 0; 12 existing warnings remain outside the new adapter/tests.
- The frontend was not changed in this follow-up. Its build and 193 unit tests passed earlier in this session. A full 58-case Playwright run displayed 53 passing and 5 skipped tests, but the runner did not exit after completing cases and was interrupted; no final runner summary is available.
- Conversation persistence, admin resources, a real voice provider, and private file upload remain unimplemented.

## Security hardening follow-up (2026-11-24)

- Initial baseline before this follow-up: Backend unit `npm.cmd test -- --runInBand` passed (23 suites, 107 tests); Frontend unit `npm.cmd test -- --reporter=dot` passed (35 files, 201 tests); Backend and Frontend builds passed.
- After hardening, focused Backend security tests passed (7 suites, 39 tests) and `npm.cmd run build` passed. Focused Frontend API/configuration tests passed (2 files, 17 tests). `npm.cmd run lint` exited 0 with 12 existing warnings.
- Direct HTTP tests exercise admin user routes with absent/invalid/expired credentials, `aal1`, non-admin `aal2`, absent operation permission, and authorized `aal2` access. Supabase `getUser`/`getClaims` verification agreement and subject matching are unit-tested. These tests use mocked Supabase responses; no live Supabase MFA session was tested.
- Registry-backed initial audit: 23 advisories (2 high, 19 moderate, 2 low), all in development dependencies; `npm audit --omit=dev` found zero. `@nestjs/mau` was a direct dev dependency with no source/script/workflow use, and its tree contained the high `tmp` and `undici` advisories. It was removed with a targeted non-forced uninstall. Final full audit: 18 moderate, zero high/critical; final production-only audit: zero vulnerabilities. Remaining advisories are in Jest 30's tree; npm's offered remediation downgrades to Jest 29.7.0 (breaking), so no Jest change was made. `npm audit fix --force` was not run. `npm ls --depth=0`, `npm explain jest`, and `npm explain @nestjs/mau` were run before removal. No CI workflow directory was present to establish whether Jest runs in CI.
- PostgreSQL role/RLS checks, production TLS, Vercel CSP browser reports, and live AI Engine tests were not run. The available prior DB report documents superuser test execution; it does not prove production-role RLS enforcement.
- Final Backend unit after removing the unused vulnerable tool: 28 suites, 137 tests passed. Backend build passed again after the final AI destination adjustment; its AI factory/destination/transport tests passed (3 suites, 24 tests). Frontend unit: 35 files, 212 tests passed. Frontend production build passed after final URL validation. Backend lint exited 0 with 12 warnings; Frontend lint exited 0 with 6 warnings (duplicate localization keys and unused variables).
- `npm.cmd run test:e2e:mock -- --runInBand`: 1 suite, 6 tests passed. Database-backed `npm.cmd run test:e2e -- --runInBand` did not run tests because `TEST_DATABASE_URL` and `.env.test` were absent; its guard rejected startup. No `psql` binary or running Docker daemon was available, and no production/live database was touched.
- Frontend Playwright: 58 passed, 5 skipped, 1 failed in a desktop analysis-flow test while all mobile cases passed. The same desktop analysis spec was rerun alone: 4 passed. This indicates a timing-sensitive suite failure under parallel load; the original result remains recorded as failed and the test was not changed.
- `git diff --check` passed in the frontend checkout with line-ending normalization warnings. The workspace root and backend have no Git metadata. The frontend checkout had substantial pre-existing modifications before this work; they were preserved.
- Full post-change API/browser checks against a live backend, PostgreSQL non-superuser/RLS checks, live Supabase AAL tests, CSP staging reports, and real AI Engine response validation remain unverified.

## Phase finale staging/dev (2026-11-24)

### Environnements et services réels

- Supabase de staging : non configuré; aucune valeur d'un `.env` n'a été utilisée. Les tests de MFA restent simulés, y compris les cas `aal1`, `aal2`, rôle, permission, expiration et token invalide.
- PostgreSQL isolé : indisponible. Absents: `TEST_DATABASE_URL`, `.env.test`, `psql`, `postgres` et un daemon Docker. `npm.cmd run test:e2e -- --runInBand` s'arrête au garde de sécurité avant exécution des tests. Aucun test DB/RLS à rôle réduit n'a été validé.
- CSP : aucun déploiement staging ou rapport navigateur disponible. La politique reste Report-Only; aucune origine n'a été ajoutée et aucune violation n'est inventée.
- AI Engine : absent et non configuré. Les tests du client HTTP utilisent `fetch` simulé; aucun egress réseau réel n'est testé.

### Audit npm final

| Commande | Résultat |
| --- | --- |
| `npm.cmd audit` | 18 moderate, 0 high, 0 critical; tous dans le graphe dev Jest |
| `npm.cmd audit --omit=dev` | 0 vulnerabilities |
| `npm.cmd audit fix --dry-run` | Aperçu proposait `glob` 13.0.7 et `babel-plugin-istanbul` 8.0.2 mais conservait les 18 avis; aucun de ces changements sans effet n'a été appliqué |

Les détails des 18 packages, chemins, advisories et la raison du maintien de Jest 30 sont dans `SECURITY_REVIEW.md`. `@nestjs/mau` demeure retiré. Aucun `npm audit fix --force` et aucune rétrogradation Jest n'ont été exécutés.

### Playwright stabilisé

| Exécution | Réussites | Échecs | Ignorés | Code sortie | Durée | Serveur local |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| Complète finale 1 | 59 | 0 | 5 | 0 | 2.3 min | arrêté par SIGINT, fermeture normale confirmée |
| Complète finale 2 | 59 | 0 | 5 | 0 | 2.3 min | arrêté par SIGINT, fermeture normale confirmée |

Les traces de diagnostic ont identifié deux causes de timing: l'horloge Playwright n'était pas réellement en pause et un module lazy dépassait le timeout de 5 s sous charge. Les tests attendent maintenant explicitement le chargement lazy et utilisent `pauseAt()` avant d'avancer le délai simulé. Le runner isole l'API à un port loopback fermé pour interdire tout appel accidentel au backend configuré; l'origine d'intégration optionnelle est validée comme loopback uniquement. Les 5 skips sont expliqués par l'absence de Backend de test et les configurations spécifiques desktop/mobile. Aucun test n'a été supprimé.

La suite complète Backend (28 suites/137 tests), Frontend (35 fichiers/212 tests), builds et linters ont également été exécutés pendant cette phase précédente; Backend DB et MFA réels demeurent non validés.

### Conservation et télémetrie

La rétention documentée reste une proposition, sans purge automatique, TTL ni tâche planifiée trouvée dans le code. Les options de la page admin sont simulées. Le module Observe reste opt-in et aucune télémétrie externe n'a été envoyée. Aucune transmission de corps de requête n'a été trouvée dans le logger/filtres applicatifs.

### AI Engine

Les checks de premier niveau des réponses et la réconciliation des citations contre les sources validées sont implémentés dans `PublicApiService`. Les tests du client, destinations, redirections, erreurs et timeouts sont simulés; schémas imbriqués stricts, service réel et restrictions egress restent à valider.
