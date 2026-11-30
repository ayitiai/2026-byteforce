# AI.2B.7A — Supabase DEVELOPMENT Logical Backup

**Final status: EXPORT_COMPLETED**  
**Backup directory:** `C:\workspace-development\juripredict-backups\20261129-230548\`  
**Project reference:** `mngoianmkooynrnaoawc` (DEVELOPMENT)

## Résumé

Une sauvegarde logique PostgreSQL de la base `postgres` a été exportée avec PostgreSQL Client Tools 18.7 via le pooler de session Supabase. Le certificat a été validé avec TLS `verify-full`. `pg_dump` et `pg_dumpall` ont été configurés pour n’ouvrir que des sessions `default_transaction_read_only=on`; les contrôles PostgreSQL précédents ont également confirmé `transaction_read_only=on`. Aucun DDL, DML, migration, synchronisation TypeORM, changement de réglage, ni restauration n’a été exécuté.

Les quatre fichiers d’export sont non vides. `pg_restore --list` a lu l’archive personnalisée (600 entrées TOC, 41 entrées `TABLE DATA`); les fichiers SQL de schéma et de données ont été extraits localement de cette même archive. Les quatre SHA-256 correspondent à `backup-manifest.sha256`. Cela vérifie l’intégrité de l’export et sa lisibilité, mais **ne constitue pas une répétition de restauration**.

## Compatibilité et identité

| Contrôle | Résultat | Preuve |
|---|---|---|
| Projet | `mngoianmkooynrnaoawc` | Suffixe du rôle pooler et référence de `SUPABASE_URL` concordants avec la référence DEVELOPMENT approuvée auparavant. Seule la référence projet est rapportée. |
| Pooler | Supabase **Session Pooler**, port `5432` | Hôte de pooler et rôle vérifiés sans afficher l’hôte ni l’URL; la documentation Supabase fournit le Session Pooler en port 5432. Le port `6543` correspond au Transaction Pooler. [Sauvegarde via Supabase CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) |
| Serveur distant | PostgreSQL `17.12`, base `postgres` | Requête `SELECT version(), current_database()` en transaction `READ ONLY`; la taille de base rapportée au même contrôle était de 11 482 803 octets. |
| Outils locaux | `pg_dump` 18.7; `pg_restore` 18.7; `pg_dumpall` 18.7; `psql` 18.7 | Versions exécutées depuis PostgreSQL Client Tools 18. |
| Compatibilité | Compatible pour lire/dumper ce serveur | La documentation officielle PostgreSQL 18 dit que `pg_dump` peut exporter depuis un serveur PostgreSQL plus ancien que son propre major version et refuse un serveur plus récent. Ici client 18.7 → serveur 17.12. [Documentation PostgreSQL 18 — pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html) |
| TLS | Certificat vérifié | L’application a confirmé CA lisible et `rejectUnauthorized=true`; `psql` et `pg_dump` ont réussi avec `PGSSLMODE=verify-full` et le CA configuré via `PGSSLROOTCERT`. Un override hérité du shell d’exécution a été retiré du processus avant la vérification; `backend/.env` ne le définissait pas. Il n’a pas été activé pour la connexion/export. |
| CLI Supabase | Non trouvé dans le PATH ni les emplacements d’installation usuels vérifiés par cette session | L’information de contexte indiquait que le CLI était installé, mais son exécutable n’était pas disponible dans l’environnement d’exécution actuel. Il n’a pas été installé. La méthode PostgreSQL directe a donc été utilisée comme solution de repli. La documentation Supabase décrit les exports séparés `roles.sql`, `schema.sql` et `data.sql` par CLI, mais avertit aussi que les schémas gérés peuvent avoir des limites spécifiques. [Guide officiel Supabase CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) |

## Portée inspectée avant export

L’inspection distante était exclusivement cataloguée et exécutée en lecture seule. Les schémas non système observés étaient `auth`, `extensions`, `graphql`, `graphql_public`, `pgbouncer`, `public`, `realtime`, `storage` et `vault`, ainsi que `information_schema`, `pg_catalog` et `pg_toast` dans l’inventaire général.

- **Schéma applicatif du dépôt :** aucun schéma métier distinct. `public` contient seulement `migrations`, sa séquence et son index primaire; `public.migrations` ne contient aucune ligne. Aucun objet métier des dix migrations TypeORM n’existait dans `public` au contrôle précédent, confirmé sans historique TypeORM dans la requête actuelle.
- **Objets Supabase présents :** `auth` (27 tables et une séquence), `extensions` (deux vues), `realtime` (deux tables, une table partitionnée et une séquence), `storage` (10 tables), `vault` (une table et une vue); `graphql`/`graphql_public` et `pgbouncer` hébergent des fonctions. Ces schémas sont gérés par Supabase et ne sont pas des tables métier JuriPredict.
- **Extensions installées :** `pg_stat_statements` 1.11, `pgcrypto` 1.3, `plpgsql` 1.0, `supabase_vault` 0.3.2 et `uuid-ossp` 1.1. La TOC de l’archive inclut les demandes d’extension `pg_stat_statements`, `pgcrypto`, `supabase_vault` et `uuid-ossp`; `plpgsql` est une extension système. `vector` est disponible mais n’est pas installé; il ne figure pas dans l’archive.
- **Fonctions et triggers :** inventaire de 109 fonctions non système et 12 triggers utilisateur avant export. Les entrées correspondantes sont incluses parmi les 600 entrées TOC de l’archive.
- **RLS :** aucune politique n’a été retournée par `pg_policies`. L’archive contient les définitions PostgreSQL et ACL de base; cela ne valide pas le fonctionnement des services Supabase après restauration.
- **Rôles :** 15 rôles non internes ont été vus dans les catalogues. Le fichier de rôles est un export `pg_dumpall --roles-only --no-role-passwords`; le contrôle du texte n’a trouvé aucune clause de mot de passe.

L’archive TOC confirme les schémas `auth`, `extensions`, `graphql`, `graphql_public`, `pgbouncer`, `public`, `realtime`, `storage` et `vault`. `database.dump` contient 41 entrées `TABLE DATA`; les données n’ont pas été imprimées, examinées ou copiées dans le rapport.

## Méthode et commandes (valeurs sensibles retirées)

Les secrets sont restés dans la configuration locale hors du rapport et des journaux. Les commandes ont reçu les paramètres de connexion séparément et ont utilisé un fichier pass temporaire (`PGPASSFILE`) dans le dossier protégé; ce fichier a été supprimé après les commandes. Le processus avait `PGSSLMODE=verify-full`, le CA configuré, et `PGOPTIONS=-c default_transaction_read_only=on`. Le rôle/nom d’hôte et la chaîne de connexion ne sont pas reproduits.

```text
pg_dump --host <Session Pooler DEVELOPMENT> --port 5432 --username <role pooler DEVELOPMENT> --dbname postgres --no-password --format=custom --quote-all-identifiers --lock-wait-timeout=20s --verbose --file database.dump

pg_dumpall --host <Session Pooler DEVELOPMENT> --port 5432 --username <role pooler DEVELOPMENT> --no-password --database=postgres --roles-only --no-role-passwords --verbose --file roles.sql

pg_restore --schema-only --exit-on-error --file schema.sql database.dump
pg_restore --data-only --exit-on-error --file data.sql database.dump
pg_restore --list database.dump
```

`schema.sql` et `data.sql` proviennent de l’archive personnalisée, pas de deux snapshots distants distincts. `roles.sql` est un export cluster-level distinct sans mots de passe. Les rôles intégrés/gérés Supabase et leurs permissions ne sont pas garantis réimportables tels quels dans un autre projet; ne pas exécuter ce fichier de rôles à l’aveugle.

### Tentative locale corrigée

Le premier lancement de `pg_dumpall` a échoué avant connexion car l’option `--dbname` attendait une chaîne de connexion et a interprété `postgres` de façon invalide. Aucun échange avec le serveur ni modification distante n’a résulté de cette tentative. La commande a été corrigée avec `--database=postgres`, et l’export des rôles a ensuite réussi sans erreur ni avertissement. L’historique est conservé dans `attempt-history.log`; `export.log` décrit uniquement la série finale réussie, sans erreur, avertissement, secret ni chaîne de connexion.

## Fichiers et empreintes SHA-256

| Fichier | Taille | SHA-256 |
|---|---:|---|
| `database.dump` | 405 837 octets | `9c9ce9c8c5c9ce4f3210d33eb2bcd0578cb8e6ba7b0fbf80e49edca0b0ce3733` |
| `roles.sql` | 5 972 octets | `c4399138da08cef6f0f48f27049526e4e514ce78d51b599e77afbdd5164d1311` |
| `schema.sql` | 334 886 octets | `c1e6b046220cf35451d19d91187025adbe314decb2377f6295eb01fcc1317bdb` |
| `data.sql` | 27 325 octets | `cdd65e57ada69584bf79f96ee4da7d20a3f57a405f469203c412b3dcb24ea701` |

Le dossier `C:\workspace-development\juripredict-backups\20261129-230548\` est hors du dépôt Git. L’héritage ACL du dossier a été désactivé; les accès Full Control explicites sont limités à l’utilisateur courant, `SYSTEM` et au groupe local Administrators. L’état du chiffrement du disque (BitLocker) n’a pas été vérifié. Les fichiers contiennent potentiellement des données sensibles de la base et doivent rester dans ce dossier protégé. `backup-metadata.json`, `backup-manifest.sha256`, `export.log` et `attempt-history.log` accompagnent les exports.

## Limites de portée et de restauration

- Une archive `pg_dump` concerne une base PostgreSQL. Elle ne sauvegarde pas les réglages du projet, les clés/API Supabase, Edge Functions, secrets du Dashboard, paramètres Auth/Realtime, historique de sauvegardes/PITR, ni les objets binaires stockés via l’API Storage.
- Les catalogues et la TOC démontrent que des objets PostgreSQL des schémas `auth` et `storage` sont dans l’export. Cela ne prouve pas que le service Supabase Auth est entièrement restaurable; les fichiers binaires des objets Storage ne résident pas dans la base et sont exclus.
- Les extensions et bibliothèques côté serveur ne sont pas intégrées à un export logique comme des binaires. Une destination doit supporter les extensions/versions attendues; `vector` n’est pas encore installé.
- La restauration réelle n’a pas été tentée. Les fichiers `schema.sql`/`data.sql` ne sont pas une recette de restauration testée, et les rôles gérés peuvent exiger adaptation sur une nouvelle instance Supabase.
- Le fichier contient le contenu logique de la base; les tables d’Auth ou autres peuvent inclure des identifiants/tokens. Le rapport ne contient aucune donnée utilisateur ou secret.
- L’export logique ne remplace pas une sauvegarde gérée Supabase/PITR et ne certifie pas une restauration isolée.

## État distant et autorisation

Le contrôle PostgreSQL en lecture seule a confirmé le serveur 17.12 et le registre TypeORM vide. Le `pg_dump` et le `pg_dumpall` ont effectué des lectures uniquement, avec `default_transaction_read_only=on`; les exports SQL ont été créés localement depuis l’archive. **La base DEVELOPMENT est restée inchangée et les dix migrations restent en attente.**

**Aucune migration ni restauration n’est autorisée par cette phase.**
