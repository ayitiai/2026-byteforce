# Phase 8.3 — Rapport des migrations

## Résultat chiffré

- Migrations TypeORM présentes avant changement : **7**.
- Migrations TypeORM ajoutées : **1** (`1794877000000-AdminAccountLifecycleAndAudit.ts`).
- Total de fichiers de migration après changement : **8**.
- Entités/table métier couvertes après changement : **10** (9 existantes + `AdminAuditLog`).
- Tables métier couvertes : **10** (9 existantes + `admin_audit_log`).
- Nouvelles tables justifiées : **1**. Colonnes ajoutées à `user` : **2**.
- Migrations appliquées dans un environnement vérifié : **0**.
- Migrations dont l’état d’application reste non vérifié : **8/8**; l’état de `public.migrations` n’a pas été consulté.

## Chaîne et responsabilité

TypeORM est la seule chaîne de migration trouvée : `backend/src/database/data-source.ts` charge `backend/src/migrations/*{.ts,.js}` et les scripts `migration:run`, `migration:show`, `migration:revert` pointent sur ce DataSource. `synchronize: false` dans Nest et le DataSource. Aucun SQL Supabase concurrent n’a été trouvé. Ne pas lancer `migration:run` avant identification et autorisation explicite de la base visée; aucune base locale de test jetable n’est identifiée dans le dépôt.

## Inventaire chronologique

| Fichier | Objectif / structures | Validation code | État d’application |
|---|---|---|---|
| `1794847931041-InitialLegalCaseModel.ts` | Tables `roles`, `user-role`, `user`, `legal_case`, `legal_case_revision`; FK, enums et index initiaux | Revue statique | Non vérifié |
| `1794859226830-SecurePublicSchemaRLS.ts` | RLS sur tables de domaine initiales et `migrations`; retrait privilèges anon/authenticated | Revue statique; aucune policy SQL trouvée | Non vérifié |
| `1794871317453-KnowledgeBaseModel.ts` | `legal_source`, `legal_source_chunk`, contraintes/index et RLS | Revue statique | Non vérifié |
| `1794873886182-LegalSourceFullTextSearch.ts` | `searchVector` générée et index GIN | Revue statique | Non vérifié |
| `1794875000000-LegalSourceVerificationMetadata.ts` | `verifiedAt`, `verifiedBy`, `verificationStatus` | Revue statique | Non vérifié |
| `1794876000000-LegalAnalysisPersistence.ts` | `legal_analysis`, `legal_action_step`, FK, contraintes, index, RLS | Revue statique | Non vérifié |
| `1794876500000-LegalAnalysisOwnerCaseIntegrity.ts` | Unicité composée dossier/propriétaire et FK propriétaire/dossier | Revue statique | Non vérifié |
| `1794877000000-AdminAccountLifecycleAndAudit.ts` | `user.status`, `user.lastActive`, index status/date et nouvelle table `admin_audit_log`, index, RLS et révocation des privilèges client | 2 tests unitaires avec QueryRunner simulé; build Nest réussi; pas de test PostgreSQL | Non appliquée dans un environnement vérifié; application non vérifiée |

## Détail de la nouvelle migration

**Objectif.** Rendre le filtre/statut utilisateur admin représentable et persister les événements de consultation privilégiée sans enregistrer de contenu sensible.

**Dépendance.** Les migrations précédentes doivent avoir créé `public.user`, `uuid_generate_v4()` et les rôles PostgreSQL Supabase `anon`/`authenticated`. La migration ne les recrée pas. Elle suppose que l’utilisateur d’exécution de migration peut modifier les tables et privilèges concernés.

**Tables/colonnes/relations.** Ajoute `user.status VARCHAR(20) NOT NULL DEFAULT 'active'`, un `CHECK` sur `active|invited|suspended`, `user.lastActive TIMESTAMPTZ NULL`; ajoute l’index `(status, createdAt)`. Crée `admin_audit_log(id UUID, actorId UUID, action VARCHAR(100), resourceType VARCHAR(100), resourceId VARCHAR(200) NULL, createdAt TIMESTAMPTZ)`. `actorId` n’a volontairement pas de FK, car la correspondance Supabase Auth/profil local n’est pas garantie; aucune cascade n’est ajoutée.

**RLS.** RLS activée sur `admin_audit_log`; aucun `CREATE POLICY`; privilèges révoqués de `PUBLIC`, `anon`, `authenticated`. Aucune modification des RLS existantes.

**Rollback.** Le `down` supprime la nouvelle table, son historique, les deux colonnes et l’index/contrainte associés. Le rollback est techniquement défini mais **destructif pour les données introduites après déploiement**; sauvegarder et obtenir l’accord opérationnel avant toute exécution.

## Vérifications exécutées

- `npm.cmd test -- --runInBand src/modules/admin src/migrations/1794877000000-AdminAccountLifecycleAndAudit.spec.ts` : **3 suites, 13 tests réussis**.
- `npm.cmd test -- --runInBand` : **31 suites, 151 tests réussis**.
- `npm.cmd run build` : réussi.
- `npm.cmd run lint` : réussi avec 12 avertissements préexistants hors des nouveaux fichiers admin/migration.
- Les tests de migration vérifient l’ordre et le texte des instructions SQL avec un mock; ils ne prouvent ni l’exécutabilité PostgreSQL ni l’efficacité RLS.
- Aucun `migration:run`, `db reset`, rollback, accès Supabase distant ou commande de schéma réel n’a été lancé.
