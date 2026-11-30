# Inventaire des migrations présentes

Recherche de fichiers `*.ts`/`*.sql` migration dans workspace hors `node_modules`/`.venv`; seul `backend/src/migrations/` contient les migrations TypeORM. Aucun répertoire Supabase migrations distinct ni script SQL de migration recensé. DataSource charge `../migrations/*{.ts,.js}` et TypeORM utilise son mécanisme de journalisation; table/historique réel non consulté.

| # | Fichier / identifiant | Objets et changements | Rollback / risque |
|---:|---|---|---|
| 1 | `1794847931041-InitialLegalCaseModel.ts` | tables `roles`, `user-role`, `user`, `legal_case_revision`, `legal_case`; enums case; FK user-role/case/revision; indexes case/revision | `down` supprime index, tables et enums : destructif pour données |
| 2 | `1794859226830-SecurePublicSchemaRLS.ts` | RLS + REVOKE sur user, user-role, roles, legal_case, revision, migrations | `down` GRANT ALL anon/authenticated et DISABLE RLS : réouvre accès large |
| 3 | `1794871317453-KnowledgeBaseModel.ts` | enums source type/domain; tables `legal_source`, `legal_source_chunk`; FK/cascade/index; RLS+REVOKE | `down` drop FK/index/tables/types : perte données source/chunks |
| 4 | `1794873886182-LegalSourceFullTextSearch.ts` | colonne générée `searchVector` tsvector + index GIN | rollback supprime colonne/index; donnée calculée, mais affecte recherche |
| 5 | `1794875000000-LegalSourceVerificationMetadata.ts` | `verifiedAt`, `verifiedBy`, `verificationStatus` sur source | rollback supprime les métadonnées de vérification |
| 6 | `1794876000000-LegalAnalysisPersistence.ts` | tables `legal_analysis`, `legal_action_step`; contraintes status/grounding/unique/FK/index; RLS+REVOKE | `down` supprime analyses et actions : perte données |
| 7 | `1794876500000-LegalAnalysisOwnerCaseIntegrity.ts` | unique composite case(id,user-id), FK composite analysis(case,owner) | rollback retire garantie d'intégrité owner/case |

Les identifiants sont croissants, pas de doublon observé. Toutes déclarent `up()` et `down()`. Plusieurs down sont irréversiblement destructifs par nature; ne jamais les utiliser sans sauvegarde/plan. Les migrations 2/3/6 ne créent pas de policies RLS. La table `migrations` dans migration #2 est probablement l'historique TypeORM, mais l'existence et la forme ne sont pas vérifiées en DB.
