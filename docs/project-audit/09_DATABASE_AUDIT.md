# Audit PostgreSQL

Migrations créent users/roles/cases/revisions, legal sources/chunks, index FTS, metadata verification, analyses/actions et RLS. `backend/src/database/data-source.ts` fixe `synchronize:false` et énumère les entités.

`1794859226830-SecurePublicSchemaRLS.ts` active RLS sur tables sélectionnées et révoque `anon, authenticated`; aucune instruction CREATE POLICY trouvée dans migrations examinées. Cela bloque les rôles PostgREST révoqués mais ne garantit pas l'isolation de l'application. Le commentaire indique connexion backend `postgres` BYPASSRLS; réalité du rôle et grants inconnus faute d'accès DB.

Recherche utilise index GIN/full-text. Pas d'extension ou table vectorielle constatée. Aucune migration exécutée sur base vierge, aucun rollback validé sur fixture jetable. Avant staging: comparaison entités/schema, initialisation vierge, droits least-privilege, tests d'isolation et restore de backup. Ne pas activer synchronize.
