# Phase 8.6.3 — Rapport des migrations et privilèges

Date : 28 novembre 2026. Source officielle du schéma : TypeORM CLI via `backend/src/database/data-source.ts`, migrations dans `backend/src/migrations`. `synchronize: false`. Aucun autre outil de migration n'a été constaté. Aucune base distante n'a été contactée.

## Inventaire

| Migration | Présente dans le dépôt | État test isolé | Staging | Production | Résumé sécurité |
|---|---|---|---|---|---|
| `1794847931041-InitialLegalCaseModel.ts` | Oui | Appliquée en base éphémère | Non vérifié | Non vérifié | Schéma utilisateurs/rôles/dossiers; sans RLS dans ce fichier |
| `1794859226830-SecurePublicSchemaRLS.ts` | Oui | Appliquée en base éphémère | Non vérifié | Non vérifié | RLS + REVOKE `anon`,`authenticated` sur 6 tables; `down()` réaccorde ALL et désactive RLS |
| `1794871317453-KnowledgeBaseModel.ts` | Oui | Appliquée en base éphémère | Non vérifié | Non vérifié | RLS + REVOKE clients sur `legal_source`, `legal_source_chunk` |
| `1794873886182-LegalSourceFullTextSearch.ts` | Oui | Appliquée en base éphémère | Non vérifié | Non vérifié | Tsvector généré et index GIN; pas de policy |
| `1794875000000-LegalSourceVerificationMetadata.ts` | Oui | Appliquée en base éphémère | Non vérifié | Non vérifié | Colonnes de vérification; pas de policy |
| `1794876000000-LegalAnalysisPersistence.ts` | Oui | Appliquée en base éphémère | Non vérifié | Non vérifié | Tables analyses/étapes, RLS et REVOKE clients |
| `1794876500000-LegalAnalysisOwnerCaseIntegrity.ts` | Oui | Appliquée en base éphémère | Non vérifié | Non vérifié | FK propriétaire/dossier et unicité composite |
| `1794877000000-AdminAccountLifecycleAndAudit.ts` | Oui | Appliquée en base éphémère | Non vérifié | Non vérifié | Champs statut/activité; RLS audit et REVOKE PUBLIC/client |
| `1794878000000-EnforceBackendOnlyDataAccess.ts` | Oui | Appliquée en base éphémère | Non vérifié | Non vérifié | RLS + REVOKE PUBLIC/client sur 11 tables; rollback automatique interdit |

La présence d'un fichier n'établit pas son application. `npm.cmd run test:e2e:isolated` a appliqué et vérifié les 9 migrations sur deux exécutions successives en bases PostgreSQL temporaires vierges; chaque cluster a été arrêté et supprimé après réussite. Staging et production demeurent non vérifiés. Le diagnostic initial `pg_ctl` est décrit dans `27_WINDOWS_POSTGRES_DIAGNOSTIC.md`.

## Findings sur le DDL

- Avant cette migration, aucune policy explicite n'existait dans les huit migrations initialement examinées. Avec cette migration, le nombre de policies reste intentionnellement nul.
- La migration initiale omet d'ajouter RLS elle-même à `user`, `user-role`, `roles`, `legal_case`, `legal_case_revision`; la migration de sécurité suivante l'active. La migration ajoutée réconcilie explicitement les 11 tables applicatives et `migrations`.
- Plusieurs migrations historiques révoquent uniquement `anon` et `authenticated`; la migration ajoutée inclut également `PUBLIC`, supprimant la dépendance à l'absence de grants publics.
- Aucun privilège séquence applicatif n'est pertinent (identifiants UUID); aucune fonction, policy, vue ou trigger applicatif n'est créé par les migrations inspectées.
- Les migrations historiques contiennent des rollbacks risqués (dont réattribution des droits et désactivation de RLS dans la migration 2; suppression des données audit et colonnes dans la migration 8). Aucun rollback n'a été exécuté. Ne pas les lancer sans procédure dédiée.
- Le rôle TypeORM configuré se nomme par variable `DB_USER`; sa valeur effective n'a pas été lue ni vérifiée. Les commentaires historiques revendiquent `postgres`/`BYPASSRLS`, ce qui doit être traité comme une hypothèse de configuration, non comme une preuve de déploiement.

## Commande de validation locale

```powershell
cd backend
npm.cmd run test:e2e:isolated
```

Dernière exécution : PostgreSQL 18.7, 9/9 migrations, validation de schéma sans écart, 6 suites/28 E2E passés. Voir `29_DATABASE_MIGRATION_EXECUTION.md` et `30_ADMIN_POSTGRES_E2E_RESULTS.md`.

Le script vérifie un cluster loopback temporaire, crée `anon` et `authenticated` NOLOGIN uniquement dans ce cluster, applique les migrations TypeORM, puis lance `scripts/test-rls-security.mjs`. En cas d'échec, il conserve le dossier temporaire pour diagnostic; après réussite, il retire seulement son propre dossier temporaire validé par marqueur.
