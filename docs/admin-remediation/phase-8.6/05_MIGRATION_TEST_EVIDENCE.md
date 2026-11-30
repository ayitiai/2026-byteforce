# Phase 8.6.2 — Preuves d’application et de vérification des migrations

## Mécanisme et prérequis

Le mécanisme utilisé est le CLI TypeORM avec `backend/src/database/data-source.ts` et les migrations sous `backend/src/migrations`. `synchronize` est désactivé dans le DataSource et dans l’application NestJS. Un seul mécanisme a appliqué le schéma : TypeORM `migration:run`, en ordre de timestamp. Aucun `db reset`, `migration:revert`, second outil de migration, migration distante ou remplacement de migration n’a été lancé.

Les huit migrations réelles, dans l’ordre observé :

1. `1794847931041-InitialLegalCaseModel.ts`
2. `1794859226830-SecurePublicSchemaRLS.ts`
3. `1794871317453-KnowledgeBaseModel.ts`
4. `1794873886182-LegalSourceFullTextSearch.ts`
5. `1794875000000-LegalSourceVerificationMetadata.ts`
6. `1794876000000-LegalAnalysisPersistence.ts`
7. `1794876500000-LegalAnalysisOwnerCaseIntegrity.ts`
8. `1794877000000-AdminAccountLifecycleAndAudit.ts`

Les UUID par défaut utilisent `uuid_generate_v4()`, ce qui requiert l’extension `uuid-ossp`. Le setup la crée sur la base test vierge avant TypeORM. La recherche `tsvector`, la configuration linguistique `french` et l’index GIN sont des fonctions natives PostgreSQL; pgvector n’est pas requis par ces migrations. Les migrations activent RLS et révoquent des rôles Supabase `anon`/`authenticated`; le cluster temporaire fournit des rôles NOLOGIN de même nom dans son périmètre isolé. Les migrations ne créent aucune fonction ni aucun trigger applicatif.

## Résultats sur base vierge

Le CLI TypeORM a indiqué `0 migrations are already loaded`, trouvé 8 migrations et appliqué chacune dans une transaction; les huit ont été signalées réussies et la transaction a été validée. Le vérificateur PostgreSQL après migration a retourné :

| Contrôle | Résultat |
|---|---:|
| Migrations appliquées / attendues | 8 / 8 |
| Tables métier trouvées / attendues | 10 / 10 |
| Colonnes métier contrôlées / attendues | 87 / 87 |
| Index de migration contrôlés / attendus | 16 / 16 |
| Clés primaires / attendues | 11 / 11 |
| Clés étrangères / attendues | 9 / 9 |
| Contraintes `UNIQUE` / attendues | 4 / 4 |
| Contraintes `CHECK` / attendues | 4 / 4 |
| Tables protégées par RLS / attendues | 11 / 11 |
| Extension `uuid-ossp` | présente |
| Colonne générée `searchVector` (`tsvector`, GENERATED ALWAYS) | vérifiée |
| Triggers applicatifs | 0 |
| Écarts de vérification | 0 |

Les tests E2E ont ensuite initialisé l’application TypeORM contre cette base et exercé les entités de dossiers, analyses, étapes, sources, chunks, utilisateurs et audit admin. La vérification de persistance admin a relu par une deuxième connexion le fixture utilisateur et son événement d’audit après l’écriture HTTP. Voir [04_BACKEND_E2E_SETUP_REPORT.md](./04_BACKEND_E2E_SETUP_REPORT.md).

`typeorm schema:log` a aussi été essayé en lecture seule, mais ne peut pas comparer ici la colonne générée car il cherche `typeorm_metadata`, table absente des migrations existantes. Cette commande n’a pas modifié la base. La compatibilité a donc été vérifiée par introspection du catalogue PostgreSQL, initialisation TypeORM sans synchronisation, et opérations E2E réelles sur les entités utilisées; aucune table de métadonnées hors migration n’a été créée pour faire passer ce diagnostic.

## Commande de reproduction

```powershell
npm.cmd run test:e2e:isolated
```

Le lanceur conserve un cluster temporaire pour inspection si une étape échoue. Après réussite, il arrête puis retire uniquement son propre dossier temporaire après contrôle du marqueur d’appartenance et du chemin sous `%TEMP%`.
