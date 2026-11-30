# Phase 8.6.2B — Diagnostic Windows/PostgreSQL

Date : 28 novembre 2026. Vérifications locales seulement; aucune installation, modification de registre, règle pare-feu, migration distante ou lecture de secret n'a été effectuée.

## Environnement observé

| Élément | Résultat |
|---|---|
| Windows | Windows 10, version NT 10.0, build 19045.6466 |
| PostgreSQL installé | Oui, PostgreSQL 18.7 sous `C:\Program Files\PostgreSQL\18\bin` |
| Service PostgreSQL | `postgresql-x64-18`, Running, démarrage automatique; configuré par l'installateur pour le compte `NT AUTHORITY\NetworkService` |
| Service data directory | `C:\Program Files\PostgreSQL\18\data`; accès direct refusé à l'agent, donc aucune inspection ni réutilisation de ce cluster |
| Port 5432 | Occupé; `pg_isready` signale le serveur local comme acceptant des connexions. Le harnais n'utilise pas ce port |
| `psql`, `pg_ctl`, `initdb` | Présents avec PostgreSQL 18.7; pas dans le PATH. `postgres.exe` et `pg_config.exe` également présents |
| Docker | CLI client 29.9.1 présent; moteur indisponible, pipe `docker_engine` absent |
| WSL | commande présente mais aucune distribution utilisable confirmée; `wsl --status` retourne le code 50 |
| Node/PostgreSQL | `pg@8.23.1`, `typeorm@1.1.2` dans le backend |

`TEST_DATABASE_URL` n'était pas configurée dans le processus et `backend/.env.test` était absent. L'exemple de test existe. La configuration TypeORM du test passe par `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE`; `synchronize` est désactivé. Les outils n'ont pas exposé de valeur secrète.

## Cause constatée

La première exécution a réussi à initialiser un répertoire de cluster temporaire, mais `pg_ctl start` s'est arrêté avant d'ouvrir le serveur. Les messages exacts étaient : `could not create restricted token: error code 87`, puis `could not start server: error code 3`. `initdb` affiche également ces avertissements pendant sa tentative de repli, mais termine l'initialisation avec succès. PostgreSQL 18.7 est installé, le service PostgreSQL local répond sur 5432, et les extensions requises sont fournies. La cause de l'échec de démarrage était donc le chemin Windows de `pg_ctl` qui tente de créer/réutiliser un jeton de processus restreint, opération refusée dans l'environnement Windows géré. Le code 87 correspond à `ERROR_INVALID_PARAMETER`; le repli de réexécution se termine avec le code 3. Ce n'était ni un serveur absent, ni une incompatibilité de version, ni un port aléatoire déjà occupé, ni une migration SQL en échec.

## Résolution vérifiée

Le harnais `backend/scripts/run-isolated-e2e.mjs` démarre désormais `postgres.exe` directement sous l'utilisateur du processus, avec un cluster neuf, SCRAM, port aléatoire et écoute limitée à `127.0.0.1`. Il vérifie par connexion que l'adresse serveur est bien la boucle locale avant de créer la base de test. La CLI TypeORM reçoit un `DOTENV_CONFIG_PATH` pointant vers un fichier temporaire vide (`injected env (0)`), tout en recevant explicitement la configuration DB de test. À la fin, `pg_ctl stop` arrête le cluster avec succès; le script retire uniquement son dossier temporaire après vérification du marqueur et du chemin sous `%TEMP%`.

La seconde campagne complète a utilisé PostgreSQL 18.7 sur `127.0.0.1` et réussi migrations, contrôles RLS, validation du schéma et E2E. Le service Windows PostgreSQL, son répertoire de données et son port 5432 n'ont pas été modifiés.
