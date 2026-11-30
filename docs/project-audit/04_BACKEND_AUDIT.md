# Audit Backend

## Modules et routes

NestJS compile. Modules couvrent users, legal-case/revisions, legal-analysis/actions, legal-source/chunks, legal-intake et public-api. `PublicApiController` expose GET `/api/v1/corpora`, POST `/analyze`, `/search`, GET `/articles/:id`, POST `/explain`, `/answers`. Analyse/explication/réponse sont gardées AuthGuard; corpora/search/article sont publiques dans ce contrôleur. Users applique guards de rôles et MFA/permissions sur certaines actions.

Recherche utilise PostgreSQL FTS; appels AI délégués au client HTTP ou unavailable selon configuration. Factory contient allowlist/timeout et client coupe redirects. FastAPI retourne néanmoins 503. Intake utilise un fournisseur simulé séparé.

## Sécurité et données

`main.ts`: Helmet, CORS configurable, filtre d'exception, ValidationPipe whitelist + forbidNonWhitelisted + transform; Swagger hors production. Guards JWT/MFA et vérification d'appartenance présents dans code/tests, pas validés contre un service réel.

DataSource `synchronize:false`, migrations et entités présentes. Migration RLS révoque `anon, authenticated`, mais aucune policy n'est créée. Le commentaire cite un rôle `postgres` BYPASSRLS; rôle runtime réel non vérifié. Migrations non exécutées.

## Limites

Multipart côté client sans route upload confirmée; tests 28 suites/138 passent mais aucun E2E DB réelle. Le provider intake heuristique n'est pas une IA juridique. Secrets et claims externes non testés.
