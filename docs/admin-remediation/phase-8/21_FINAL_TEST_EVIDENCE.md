# Phase 8.5 — Preuves finales de tests

Date : 28 novembre 2026. Toutes les commandes ont été lancées depuis les projets locaux. Aucun endpoint distant ni fichier `.env` n’a été interrogé.

## Frontend

- `npm.cmd test` : **37 fichiers, 220 tests réussis**.
- `npm.cmd run build` : **réussi** avec Vite.
- `npm.cmd run lint` : code de sortie **0**, six avertissements : quatre clés créole en double, un paramètre et une variable inutilisés.
- `npm.cmd run test:e2e` : **47 réussis, 12 échoués, 5 ignorés / 64**. Playwright démarre Vite local; API configurée sur `127.0.0.1:9`; les tests admin interceptent des réponses simulées.

Les 12 échecs couvrent six tests desktop/mobile. Cinq tests admin n’atteignent pas leurs intercepteurs : sans session Supabase, `getAccessToken()` renvoie 401 avant `fetch`. Le test de rôle attend aussi un bouton d’invitation que la page en consultation seule ne présente pas. Le sixième test échoue car un sélecteur de titre PDF correspond à deux cartes. Les cinq tests ignorés comprennent les cas exigeant un backend isolé. Aucune requête admin de ces E2E n’a atteint Nest.

## Backend

- `npm.cmd test -- --runInBand` : **31 suites, 151 tests réussis**. Tests unitaires; services/repositories externes simulés.
- `npm.cmd run build` : **réussi** avec Nest.
- `npm.cmd run lint` : code de sortie **0**, douze avertissements dans des fichiers auth, pipe, analyse et users.
- `npm.cmd run test:e2e` : arrêt au setup, **5 suites en échec de configuration, 0 test exécuté**. `TEST_DATABASE_URL` et `.env.test` dédié ne sont pas configurés. Le garde-fou backend n’autorise que localhost et une base dont le nom finit par `_test`; il a refusé de lancer le module et n’a pas chargé `.env`.

## PostgreSQL, Supabase et endpoints

- Tests PostgreSQL / contraintes / RLS : **0**.
- Migrations réellement appliquées ou comparées dans une base vérifiée : **0/8**.
- Tests de migration inclus dans le backend : assertions unitaires via QueryRunner simulé; aucun DDL exécuté.
- Auth réelle (401/403, token expiré, rôles, permissions, MFA/AAL2) : **0**.
- Endpoints admin validés contre Nest/PostgreSQL réels : **0**. Les tests Vitest des quatre chemins de lecture et les tests Playwright utilisent des stubs/interceptions.

L’ancienne exécution E2E backend peut démarrer uniquement après provisionnement explicite d’une base locale jetable conforme au garde-fou. Ne pas définir `TEST_DATABASE_URL` vers une base hébergée ou non isolée.

