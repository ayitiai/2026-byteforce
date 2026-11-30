# Cross-module security review

Review date: 2026-11-23. This is a source-level review plus the automated checks listed in `TEST_REPORT.md`; it is not a production penetration test.

## Security hardening follow-up (2026-11-24)

- Supabase token handling now calls `getUser(accessToken)` and `getClaims(accessToken)` and accepts assurance claims only when both verification calls succeed and the verified JWT subject matches the returned user ID. Administrative user list/detail/delete API routes require server-side `aal2`, `admin` role, and separate `users:list`, `users:read`, or `users:delete` permissions from trusted `app_metadata`. Missing claims deny by default. Direct HTTP authorization tests were added.
- Frontend API base URL validation is performed during module/build initialization. Production requires HTTPS on the standard port, an absolute valid URL, and no credentials/query/fragment. Development retains localhost HTTP. Requests reject non-relative paths and do not follow redirects.
- AI Engine configuration now checks an exact host allowlist, port allowlist, URL credentials/query/fragment, HTTPS in production, and IP/local/private host rejection. The service client does not follow redirects and retains bounded timeouts. AI Engine remains unavailable until its backend URL and service token are configured.
- Backend `.gitignore` now covers `.env` and `.env.*` while allowing example templates. Backend and workspace root have no Git metadata; frontend is a separate Git checkout with pre-existing local changes. No working `.env` contents were inspected. Frontend `.env` is ignored and `.env.example` is tracked there. A metadata-only scan of all reachable frontend `.env*` history found 17 commits touching those paths; populated credential-like assignments were not found by the placeholder/name heuristic. This is not a full secret scanner. Backend tracked state/history cannot be checked from this workspace. Rotate credentials if a separate review identifies any real value in history.
- External Observe telemetry is disabled unless `OBSERVE_ENABLED=true`. No request body capture was found in application logging. Provider behavior and deployment telemetry settings remain unverified.
- The Vercel CSP remains Report-Only. It has not been promoted because no staging browser evidence, exact production API hostname, or deployed Supabase project origin was available. The existing wildcard Supabase source and inline style allowance need environment-specific tightening before enforcement.
- PostgreSQL migrations contain RLS enablement/revocation for the listed application tables; the existing `SecurePublicSchemaRLS.down()` disables RLS and restores broad grants. No database role or production permissions were changed. Existing test evidence used superuser `postgres`, so production least privilege/RLS behavior remains unproven.
- `AI_ENGINE_ALLOWED_HOSTS` reduces accidental destination exposure but does not pin DNS answers. Network egress restrictions and DNS-rebinding defense must be completed and verified at deployment. Top-level AI response fields and answer citation UUIDs are validated in `PublicApiService`; nested response arrays still need strict schemas.
- Registry-backed audit initially reported 23 development-tree advisories (2 high, 19 moderate, 2 low), while production dependencies had zero. The two high advisories came from `tmp` and `undici` beneath the unused direct dev dependency `@nestjs/mau`; no code, script or workflow referenced it. It was removed from `package.json`/lockfile. The post-removal full audit reports 18 moderate advisories, zero high/critical; production-only audit remains at zero. Remaining findings are in Jest's development dependency tree and npm's only offered fix is a breaking downgrade to Jest 29. `npm audit fix --force` was not run. No workflow directory was present to establish CI usage.
- See `PRODUCTION_SECURITY_CONFIGURATION.md`, `AI_ENGINE_NETWORK_SECURITY.md`, `POSTGRESQL_LEAST_PRIVILEGE.md`, and `DATA_RETENTION_POLICY.md` for deployment controls and evidence still required.

## Verified protections

- Backend bearer auth validates Supabase tokens through `auth.getUser`; malformed/expired tokens fail closed.
- Analyze, explain and conversation-answer routes require a verified Supabase bearer token. Trusted singular `app_metadata.role` is mapped to backend roles; editable `user_metadata` is ignored.
- AI answer citations are resolved against chunk UUIDs; returned titles, articles, excerpts, jurisdiction, dates and verification status come from verified/current source records, not model-supplied text.
- `/users` uses `AuthGuard` and `RolesGuard`; admin user-list/detail/delete methods require server-validated `admin` role metadata.
- `/legal-cases` requires authentication and scopes reads/writes by the authenticated owner. PostgreSQL tests from Phase 3 covered cross-owner access and database owner/case integrity.
- Public search/article endpoints return only validated, currently effective sources. Search remains lexical PostgreSQL full-text, not vector retrieval.
- Nest global validation strips nothing silently: unknown DTO properties are rejected. Helmet, allowlisted CORS and global throttling are enabled.
- AI routes use an injectable interface with an unavailable provider by default. No fabricated AI output or false completed analysis is written.
- Runtime and migration PostgreSQL TLS policies require trusted TLS remotely. `.env` was not read.

## Gaps requiring release blockers

- Production DB least privilege and RLS role behavior must be verified with the actual deployed app role. Earlier local DB verification used a superuser test account, which bypasses RLS; app-layer ownership checks passed, but this does not prove production least privilege.
- No live Supabase token/MFA assurance, production TLS chain, deployment CORS or external provider was tested.
- Frontend Control Center is client-gated but calls absent `/api/v1/admin/*` routes. Do not add those operations without server RBAC, audit records and permission integration tests.
- No persistent conversation schema/routes exist, so Backend IDOR isolation for chat history is not applicable yet; Frontend local storage is not a security boundary.
- Uploads are unsupported. Do not enable file attachment sends against a real deployment until private storage, signature validation, scanning, ownership checks, retention and download authorization exist.
- Voice route/provider absent. Frontend configuration gating is not proof of service readiness.
- AI output citation IDs are checked against eligible source chunks in `PublicApiService`; a real adapter still requires nested response schemas and live contract testing.

## Required preproduction evidence

Run PostgreSQL tests with a non-superuser least-privilege app role, test RLS/owner isolation against the deployed schema, verify server-enforced admin permissions, test rate limits and error redaction, and run IDOR/file-upload tests when those modules exist. Do not infer production readiness from passing builds or unit tests.

## npm audit detail (2026-11-24)

The final registry audit reports 18 moderate, zero high/critical. Every entry is in the development/Jest dependency tree. npm offers `jest@29.7.0` as the common remediation, which is a major downgrade from Jest 30. The `npm audit fix --dry-run` preview offered only `glob` 13.0.7 and `babel-plugin-istanbul` 8.0.2 within current ranges; the preview still reported all 18 advisories, so those ineffective updates were not applied.

| Package | Installed path | Advisory source / affected chain | npm fix |
| --- | --- | --- | --- |
| `@jest/core` | `node_modules/@jest/core` | reporters, transform, config/runner/runtime/snapshot chain | Jest 29.7.0 (major) |
| `@jest/expect` | `node_modules/@jest/expect` | `jest-snapshot` | Jest 29.7.0 (major) |
| `@jest/globals` | `node_modules/@jest/globals` | `@jest/expect` | Jest 29.7.0 (major) |
| `@jest/reporters` | `node_modules/@jest/reporters` | `@jest/transform`, `glob` | Jest 29.7.0 (major) |
| `@jest/transform` | `node_modules/@jest/transform` | `babel-plugin-istanbul` | Jest 29.7.0 (major) |
| `babel-jest` | `node_modules/babel-jest` | `@jest/transform`, `babel-plugin-istanbul` | Jest 29.7.0 (major) |
| `babel-plugin-istanbul` | `node_modules/babel-plugin-istanbul` | `test-exclude` | Jest 29.7.0 (major) |
| `glob` | root and `test-exclude` nested paths | AbortSignal traversal issue and vulnerable `minimatch` | Jest 29.7.0 (major) |
| `jest` | `node_modules/jest` | Direct dev dependency; `@jest/core`, `jest-cli` | Jest 29.7.0 (major) |
| `jest-circus` | `node_modules/jest-circus` | `@jest/expect`, runtime, snapshot | Jest 29.7.0 (major) |
| `jest-cli` | `node_modules/jest-cli` | `@jest/core`, `jest-config` | Jest 29.7.0 (major) |
| `jest-config` | `node_modules/jest-config` | Babel-Jest, glob, circus, runner | Jest 29.7.0 (major) |
| `jest-resolve-dependencies` | `node_modules/jest-resolve-dependencies` | `jest-snapshot` | Jest 29.7.0 (major) |
| `jest-runner` | `node_modules/jest-runner` | `@jest/transform`, runtime | Jest 29.7.0 (major) |
| `jest-runtime` | `node_modules/jest-runtime` | globals, transform, glob, snapshot | Jest 29.7.0 (major) |
| `jest-snapshot` | `node_modules/jest-snapshot` | `@jest/transform` | Jest 29.7.0 (major) |
| `minimatch` | root and `test-exclude` nested paths | Globparts amplification DoS | Jest 29.7.0 (major) |
| `test-exclude` | `node_modules/test-exclude` | vulnerable glob/minimatch | Jest 29.7.0 (major) |

The full npm audit JSON lists paths and advisory ranges. No Jest rollback or force fix was applied.

## Phase finale de validation (2026-11-24)

### Environnements réellement disponibles

- Aucun `SUPABASE_STAGING_URL` ou `SUPABASE_TEST_URL` dédié n'est configuré. Les valeurs Supabase éventuelles de fichiers locaux n'ont pas été utilisées. Aucun test de MFA réel, token Supabase réel ou rôle admin de staging n'a été effectué.
- `TEST_DATABASE_URL` et `.env.test` sont absents; `psql`/`postgres` ne sont pas installés et la commande Docker existe mais aucun daemon n'écoute. Le test E2E DB refuse de démarrer sans une base de test loopback suffixée `_test`. Aucun test n'a touché de données DB.
- Aucun environnement/staging Vercel n'est identifié et aucune URL de Backend de staging n'est fournie. CSP maintenue en Report-Only; aucune violation CSP réelle n'a été observée ou classée.
- Aucun AI Engine n'est configuré ou disponible. Le réseau d'egress ne peut pas être inspecté depuis ce workspace.

### RLS et accès PostgreSQL

Les migrations activent RLS et révoquent `anon`/`authenticated` sur les tables mentionnées; aucune instruction `CREATE POLICY` ou `FORCE ROW LEVEL SECURITY` n'a été trouvée dans les migrations examinées. Sans policy, RLS refuse par défaut les lignes aux rôles qui n'ont pas le bypass. Le propriétaire de table, un superutilisateur et un rôle `BYPASSRLS` peuvent contourner RLS. Le rôle réel NestJS n'a pas été identifié sans utiliser les identifiants locaux; aucun rôle, grant ou schéma n'a été modifié. Les contrôles de propriété NestJS existent, mais ils ne remplacent pas la validation au DB sous le vrai rôle de runtime.

### Données, télémétrie et AI Engine

- La recherche source ne montre aucune tâche planifiée de purge/TTL ni mécanisme de rétention automatisée. L'endpoint de suppression d'utilisateur et les cascades de relations ne sont pas une politique de conservation. La page de rétention d'administration est une maquette; aucune préférence de conservation n'est appliquée.
- Observe est désactivé sans `OBSERVE_ENABLED=true`; le filtre d'exception journalise méthode, chemin, corrélation et type, sans corps ni Authorization. Aucune télémétrie staging n'a été envoyée.
- `PublicApiService` vérifie les champs supérieurs des réponses et recoupe les UUID de citations avec des chunks validés/en vigueur. Les structures imbriquées d'analyses restent sans validation stricte. Il n'existe ni service FastAPI ni réponse IA réelle.

### Playwright: diagnostic puis deux validations complètes

La trace du premier échec de chargement montrait déjà la page de résultat. `clock.install()` n'avait pas mis l'horloge en pause: le délai de 1,4 s s'écoulait pendant l'attente de navigation, puis l'assertion cherchait un statut transitoire déjà remplacé. Le test utilise maintenant `clock.pauseAt()` et `fastForward()` après l'assertion de chargement. Un autre artefact montrait `status=Chargement` pendant l'import lazy de la page admin; le timeout de cette attente passe de 5 à 15 secondes.

| Exécution complète | Réussites | Échecs | Ignorés | Code | Durée | Fermeture Vite |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| Diagnostic après correction de l'horloge, avant timeout admin | 59 | 0 | 5 | 0 | 2.8 min | SIGINT, graceful |
| Diagnostic suivant, admin lazy dépassant 5 s | 58 | 1 | 5 | 1 | 2.9 min | SIGINT, graceful |
| Validation finale indépendante 1 | 59 | 0 | 5 | 0 | 2.3 min | SIGINT, graceful |
| Validation finale indépendante 2 | 59 | 0 | 5 | 0 | 2.3 min | SIGINT, graceful |

Les 5 cas ignorés par exécution incluent les deux tests backend (desktop/mobile) faute de `PHASE3_API_ORIGIN` isolé et les skips spécifiques au projet. Le runner force l'API frontend à `127.0.0.1:9`; l'intégration backend est acceptée uniquement avec une origine HTTP loopback. Les tests restent en échec si un vrai cas API échoue; aucune indisponibilité externe n'est convertie en succès. Traces/captures sont conservées en cas d'échec. `run-e2e.mjs` affiche le mode et le résultat d'arrêt de Vite.

La validation finale est locale et simulée pour les scénarios d'UI; elle ne valide ni Supabase, ni PostgreSQL, ni CSP staging, ni AI Engine.
