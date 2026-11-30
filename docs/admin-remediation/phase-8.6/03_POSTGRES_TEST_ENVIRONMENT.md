# Phase 8.6.2 — Environnement PostgreSQL de test isolé

## Cible vérifiée

L’instance Windows PostgreSQL déjà installée n’a pas été utilisée : elle était déclarée active sur le port 5432, configurée avec `listen_addresses = '*'`, ses règles `pg_hba.conf` consultées étaient limitées aux adresses TCP de boucle locale, et `pg_ctl status` ne concordait pas avec `pg_isready`. Docker est installé, mais son moteur n’était pas disponible. Aucun `.env` n’a été lu pour choisir une cible.

À la place, `npm.cmd run test:e2e:isolated` a créé un cluster PostgreSQL **18.7 neuf et temporaire** dans le dossier Temp Windows, avec `initdb`, un port disponible et `listen_addresses=127.0.0.1`. Le cluster a sa propre base, ses propres rôles `anon` et `authenticated` (NOLOGIN) et son propre stockage; il n’a aucun lien avec le service local préexistant ni avec un projet Supabase. La variable `TEST_DATABASE_URL` a été construite par le processus pour cette base seulement. Sa valeur et son mot de passe n’ont pas été affichés ni enregistrés dans le dépôt.

La cible de l’exécution finale était `juripredict_1da610946516_test`, adresse serveur `127.0.0.1`, port `63498`, version PostgreSQL `18.7`. Le lanceur s’est connecté à cette URL, puis a comparé `current_database()` au nom attendu et `host(inet_server_addr())` à une adresse de boucle locale avant chaque opération. Les preuves de connexion affichées étaient :

```text
Ephemeral cluster isolated: postgres=18.7; address=127.0.0.1; port=63498; database=juripredict_1da610946516_test
Test database verified: database=juripredict_1da610946516_test; server=127.0.0.1; PostgreSQL=18.7; environment=loopback-test
```

Après les E2E réussis, le processus a arrêté le serveur puis supprimé uniquement son répertoire temporaire, après vérification de son marqueur d’appartenance et de son emplacement sous `%TEMP%`. L’instance Windows préexistante et les services externes n’ont pas été modifiés.

## Garde-fous et commandes préparées

Les commandes standard `migration:run`, `migration:show`, `migration:revert` et `test:e2e` passent maintenant par `scripts/test-database.mjs`. Il n’accepte que `TEST_DATABASE_URL` avec un protocole PostgreSQL, une adresse IP littérale de boucle locale, et une base finissant par `_test`. Il vérifie ensuite l’adresse réellement renvoyée par PostgreSQL, le nom de base et un commentaire d’isolation posé uniquement par `db:setup` après vérification d’une base vide. Les migrations n’utilisent jamais `DATABASE_URL`; `DB_*` vient seulement de `TEST_DATABASE_URL`. `synchronize` reste désactivé.

Pour un cluster local persistant explicitement dédié, définir `TEST_DATABASE_URL` dans l’environnement de la session, sans l’ajouter au dépôt, puis lancer depuis `backend/` :

```powershell
npm.cmd run test:e2e:db:setup
npm.cmd run test:e2e:db:migrate
npm.cmd run test:e2e:db:verify
npm.cmd run test:e2e
```

La base doit être créée à l’avance dans un cluster exclusivement dédié aux tests, vide, avec les deux rôles de groupe `anon` et `authenticated` sans droit de connexion. `db:setup` refuse une base avec relations utilisateur et ne crée pas ces rôles au niveau du cluster. Le chemin reproductible qui crée et détruit son propre cluster est `npm.cmd run test:e2e:isolated`; il requiert les binaires PostgreSQL installés (ou `POSTGRES_BIN` pointant vers leur dossier).

## Résultat

Connexion réelle confirmée sur le cluster éphémère. Les migrations et les preuves de schéma sont détaillées dans [05_MIGRATION_TEST_EVIDENCE.md](./05_MIGRATION_TEST_EVIDENCE.md); les E2E dans [04_BACKEND_E2E_SETUP_REPORT.md](./04_BACKEND_E2E_SETUP_REPORT.md).
