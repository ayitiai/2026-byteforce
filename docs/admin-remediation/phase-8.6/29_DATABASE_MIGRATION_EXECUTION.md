# Phase 8.6.2B — Exécution des migrations en test

## Source et cible

Source unique : TypeORM CLI, `backend/src/database/data-source.ts`, migrations `backend/src/migrations`. `synchronize: false`. La cible était le cluster PostgreSQL 18.7 éphémère, base `juripredict_<identifiant>_test`, serveur loopback `127.0.0.1`; le script a contrôlé son marqueur avant toute modification de schéma. Aucun autre outil n'a appliqué les migrations.

## Résultats de la base vierge

| Vérification | Résultat |
|---|---:|
| Migrations trouvées/appliquées | 9 / 9 |
| Tables métier trouvées/attendues | 10 / 10 |
| Tables avec RLS trouvées/attendues | 11 / 11 |
| Colonnes requises contrôlées/manquantes | 87 / 0 |
| Index de migration trouvés/attendus | 16 / 16 |
| Clés primaires | 11 / 11 |
| Clés étrangères | 9 / 9 |
| Contraintes UNIQUE | 4 / 4 |
| Contraintes CHECK | 4 / 4 |
| Triggers applicatifs | 0 |
| Extension `uuid-ossp` | Présente |
| Colonne générée `searchVector` | `tsvector`, GENERATED ALWAYS vérifiée |
| Écarts détectés | 0 |

La neuvième migration `1794878000000-EnforceBackendOnlyDataAccess` a été exécutée dans cette base, avec RLS activée et privilèges révoqués pour `PUBLIC`, `anon` et `authenticated` sur les 11 tables protégées. Le contrôle RLS a confirmé l'absence de privilèges et le refus SELECT/INSERT/UPDATE/DELETE sous `anon` et `authenticated`. Le runtime de test était `postgres` superutilisateur avec `BYPASSRLS`, propriétaire des tables; les policies RLS ne protègent donc pas ce rôle privilégié, comme attendu.

La CLI TypeORM utilise `dotenv/config` dans la DataSource. Pour que la campagne isolée n'importe pas `.env`, le lanceur lui transmet `DOTENV_CONFIG_PATH` vers un fichier vide contenu dans son répertoire temporaire; la sortie de la dernière campagne confirme zéro variable injectée. Les variables de connexion test sont fournies explicitement par le lanceur.

Les migrations ont ensuite été vérifiées par introspection de `pg_catalog`, initialisation des entités TypeORM et tests E2E. Les propriétés des bases de test déployées, staging et production demeurent non vérifiées. Le cluster éphémère a été arrêté puis supprimé après réussite; aucune base persistante n'a été modifiée.
