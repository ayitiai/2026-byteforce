# Phase 8.5 — État final des migrations et schéma

Date : 28 novembre 2026. Inspection statique du dépôt, sans connexion à PostgreSQL.

## Résultat vérifié

- **Migrations TypeORM présentes : 8.** Elles sont chargées par le glob déclaré dans `backend/src/database/data-source.ts` et `synchronize` est désactivé.
- **Migrations appliquées dans un environnement vérifié : 0/8.** Aucun `migration:show`, requête de catalogue, `migration:run`, reset ou rollback n’a été exécuté. La présence des fichiers n’est pas une preuve de leur application.
- **Entités importées par la DataSource : 10.**
- **Tables applicatives créées ou modifiées par les migrations : 10.** Le rapprochement entité/DDL est statique, pas un diff avec une base active.
- **Test PostgreSQL réel des migrations/contraintes/RLS : aucun.** Les tests TypeORM de migration utilisent un QueryRunner simulé.

## Ordre des migrations présentes

| Ordre | Migration | Objets déclarés / portée | État runtime |
|---:|---|---|---|
| 1 | `1794847931041-InitialLegalCaseModel.ts` | `roles`, `user-role`, `user`, `legal_case`, `legal_case_revision`; enums, clés et index | Non vérifié |
| 2 | `1794859226830-SecurePublicSchemaRLS.ts` | RLS et REVOKE sur tables existantes, dont historique TypeORM | Non vérifié |
| 3 | `1794871317453-KnowledgeBaseModel.ts` | `legal_source`, `legal_source_chunk`; enums, FK, index, RLS/REVOKE | Non vérifié |
| 4 | `1794873886182-LegalSourceFullTextSearch.ts` | colonne `searchVector` et index GIN | Non vérifié |
| 5 | `1794875000000-LegalSourceVerificationMetadata.ts` | colonnes de vérification juridique sur `legal_source` | Non vérifié |
| 6 | `1794876000000-LegalAnalysisPersistence.ts` | `legal_analysis`, `legal_action_step`; contraintes, FK, index, RLS/REVOKE | Non vérifié |
| 7 | `1794876500000-LegalAnalysisOwnerCaseIntegrity.ts` | unicité composée et FK propriétaire/dossier | Non vérifié |
| 8 | `1794877000000-AdminAccountLifecycleAndAudit.ts` | `user.status`, `user.lastActive`, index/contrainte, `admin_audit_log`, index, RLS/REVOKE | Non vérifié |

Entités/tables déclarées : `UserEntity`/`user`, `UserRole`/`user-role`, `RoleEntity`/`roles`, `LegalCase`/`legal_case`, `LegalCaseRevision`/`legal_case_revision`, `LegalSource`/`legal_source`, `LegalSourceChunk`/`legal_source_chunk`, `LegalAnalysis`/`legal_analysis`, `LegalActionStep`/`legal_action_step`, `AdminAuditLog`/`admin_audit_log`.

Les migrations décrivent relations FK/cascade entre rôles/utilisateurs et dossier/révisions; analyse/dossier possède une contrainte composée d’intégrité propriétaire. Des index couvrent recherche plein texte, statut/date utilisateur et recherches d’audit. Les types enum et valeurs CHECK sont présents dans le DDL. Leur existence réelle, leur ordre d’application et leur conformité en base ne sont pas vérifiables localement.

## RLS et privilèges

Les migrations activent RLS sur les tables applicatives ciblées, y compris `admin_audit_log`; aucune ne crée de policy explicite (`CREATE POLICY` : **0**). `anon`, `authenticated` et/ou `PUBLIC` ont des privilèges révoqués par DDL. Aucune interrogation de `pg_class`, `pg_policies`, `information_schema`, des grants, du rôle connecté ou de `BYPASSRLS` n’a été exécutée.

L’absence de policy n’établit pas l’isolation de l’API Nest. Le compte TypeORM peut être propriétaire ou privilégié et contourner RLS; inversement, le rôle runtime peut ne pas avoir le droit d’insérer les lignes d’audit nécessaires aux endpoints admin. Ces deux cas restent à vérifier dans une base test/staging isolée.

## Sécurité des opérations

La dernière migration a un rollback qui supprime la table d’audit, ses données, les colonnes `status`/`lastActive` et leur contrainte/index. D’autres rollbacks suppriment des tables/analyses ou désactivent RLS et réaccordent des privilèges clients. Aucune opération de rollback n’a été lancée; ces `down()` ne doivent pas être utilisés sans sauvegarde et plan de restauration approuvé.

Le dépôt fournit `backend/test/e2e-env-setup.ts`, qui exige une URL PostgreSQL locale dont le nom finit par `_test` et n’importe volontairement pas `.env`. La campagne E2E de cette phase s’est arrêtée avant les tests car ni variable dédiée `TEST_DATABASE_URL` ni fichier `.env.test` n’était configuré. L’exemple d’environnement seul ne constitue pas une base disponible.

