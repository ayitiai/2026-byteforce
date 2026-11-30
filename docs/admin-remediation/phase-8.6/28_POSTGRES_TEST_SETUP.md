# Phase 8.6.2B — Configuration PostgreSQL de test

## Méthode reproductible

À partir de `backend/` :

```powershell
npm.cmd run test:e2e:isolated
```

Le script utilise les binaires PostgreSQL 18 locaux, crée sous `%TEMP%` un cluster avec un nom unique, un mot de passe aléatoire stocké uniquement pendant l'exécution et une base `juripredict_<identifiant>_test`. PostgreSQL écoute uniquement sur `127.0.0.1` et l'authentification réseau utilise SCRAM. Il ne réutilise ni le service Windows existant, ni son data directory, ni le port 5432, ni une base Supabase.

Le script valide l'adresse effective du serveur, le nom de la base suffixé `_test`, le marqueur de base `juripredict:isolated-test:v1`, les rôles de test `anon`/`authenticated` NOLOGIN et l'extension `uuid-ossp`. `TEST_DATABASE_URL` est générée en mémoire par le lanceur et passée uniquement aux processus de test. Aucune chaîne de connexion complète n'est affichée.

Sous Windows géré, `pg_ctl start` échouait sur la création d'un jeton restreint. Le lanceur appelle donc directement `postgres.exe` pour le cluster éphémère. L'arrêt propre continue d'utiliser `pg_ctl stop`. Les autres plateformes gardent le chemin `pg_ctl start` existant.

Le dossier temporaire contient également un fichier d'environnement vide. `DOTENV_CONFIG_PATH` le désigne pour empêcher TypeORM CLI de charger le `.env` de l'application; la dernière sortie indique `injected env (0)`. Le dossier est retiré uniquement après arrêt correct, vérification de sa racine sous le dossier Temp et concordance du marqueur créé au démarrage. En cas d'échec, le dossier est conservé pour diagnostic; ne pas supprimer un dossier temporaire non marqué par ce script.

## Connexion TypeORM NestJS

Le lanceur définit `NODE_ENV=test` et les valeurs DB dérivées de l'URL temporaire dans l'environnement du processus : `DB_HOST=127.0.0.1`, port aléatoire du cluster, utilisateur de test `postgres`, base suffixée `_test`, SSL désactivé uniquement pour le serveur de test loopback. La DataSource et l'application gardent `synchronize: false`; le schéma est créé uniquement par les migrations TypeORM.

Le rôle de la base temporaire est `postgres` (superutilisateur, `BYPASSRLS`, propriétaire des tables). Cette configuration permet à TypeORM de lancer les migrations et constitue une preuve des droits du rôle de test seulement. Elle ne valide pas les privilèges ou le rôle runtime d'un déploiement. Le test RLS se connecte en rôle superutilisateur puis fait `SET ROLE anon` / `SET ROLE authenticated` pour vérifier les chemins clients non privilégiés.

La configuration déployée reste à vérifier séparément. Aucun contenu de `.env`/`.env.test` n'est utilisé pour les migrations isolées, et aucune modification persistante à ces fichiers, au service PostgreSQL ou aux variables système n'est requise.
