# Présence et statut d'application

## État 1 — fichiers présents

7 migrations TypeORM sont présentes dans `backend/src/migrations/` et incluses par glob dans `backend/src/database/data-source.ts`. Liste exhaustive : InitialLegalCaseModel, SecurePublicSchemaRLS, KnowledgeBaseModel, LegalSourceFullTextSearch, LegalSourceVerificationMetadata, LegalAnalysisPersistence, LegalAnalysisOwnerCaseIntegrity. Aucune migration Supabase CLI distincte trouvée.

## État 2 — base réelle

**État d'application des migrations : NON VÉRIFIÉ — accès à la base indisponible ou non autorisé.** Aucun `migration:show`, requête SQL, migration ou connexion DB exécuté. Nombre dont application vérifiée : **0 sur 7**. Fichiers présents ne prouvent pas application.

DataSource TypeORM charge le glob de migration et `synchronize:false`; l'existence d'une table TypeORM migrations est attendue du mécanisme mais non prouvée. Aucune table `supabase_migrations.schema_migrations` utilisée par le dépôt détectée. Rien ne prouve migration manquante dans la base, ni que les sept sont appliquées.
