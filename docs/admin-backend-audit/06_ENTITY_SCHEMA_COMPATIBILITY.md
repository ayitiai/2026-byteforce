# Compatibilité entités et schéma déclaré

9 entités importées par DataSource, 9 tables métier créées par migrations; rapprochement statique trouvé pour les 9. **Ce n'est pas une comparaison au schéma PostgreSQL appliqué**, et aucun synchronize n'est actif (`backend/src/database/data-source.ts:36`).

| Entité | Table | Migration(s) | Observations statiques |
|---|---|---|---|
| UserEntity | `user` | Initial | id, first-name, lastName, email unique, password, createdAt, UserRole. Auth réelle ailleurs via Supabase; stockage password local à clarifier |
| RoleEntity | `roles` | Initial | code PK, name, description |
| UserRole | `user-role` | Initial | PK composite user-id/roleCode, deux FK cascade |
| LegalCase | `legal_case` | Initial, owner integrity | owner FK, enum category/jurisdiction/status, index owner/status/date; unique composite ajouté |
| LegalCaseRevision | `legal_case_revision` | Initial | FK cascade, index case |
| LegalSource | `legal_source` | Knowledge base, verification metadata | champs source, état/date et vérification, index domain/inForce/createdAt |
| LegalSourceChunk | `legal_source_chunk` | Knowledge base, FTS | FK source cascade, unique source/reference, chunk index, language, searchVector générée/indexée |
| LegalAnalysis | `legal_analysis` | Analysis persistence, owner integrity | FK owner/case et composite case-owner, status/grounding checks, idempotency unique, JSONB sources |
| LegalActionStep | `legal_action_step` | Analysis persistence | FK analysis cascade, unique analysis/stepNumber, status check/index |

Tables requises par ces entités : 0 manquante dans les migrations présentes. En revanche de nombreux écrans admin exigent des ressources sans entité/table dédiée repérée; détail dans [08](08_ADMIN_DATABASE_COVERAGE.md). Auth service puise rôles/permissions dans Supabase `app_metadata`, pas dans `roles`/`user-role`; ces tables ne sont donc pas prouvées comme source live de RBAC.

TypeORM et migrations semblent alignés pour noms/types/index majeurs selon lecture statique; impossible d'exclure drift runtime, différences nullable/default, enum, extensions UUID ou migration déjà exécutée sans connexion DB. Ne pas régler par `synchronize:true`.
