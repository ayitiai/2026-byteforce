# Audit RLS et privilèges

Migrations TypeORM activent RLS sur tables de compte/case, sources/chunks et analyses/actions puis révoquent les droits `anon, authenticated` (fichiers RLS, KnowledgeBase, AnalysisPersistence). Recherche de `CREATE POLICY`, `CREATE FUNCTION`, `SECURITY DEFINER` dans migrations/scripts ne donne aucun policy/fonction SQL. Il n'y a pas de migration Supabase SQL séparée détectée.

### États à ne pas confondre

- **RLS activée dans migration :** oui sur tables citées par ces trois migrations.
- **Policies créées :** aucune dans le dépôt recensé.
- **Policies cohérentes :** sans policy, aucune politique ne peut être jugée cohérente.
- **Effectivement appliquée à la DB : NON VÉRIFIÉ.** Pas de lecture de DB.
- **Accès backend réel : NON VÉRIFIÉ.** Commentaires migration/documentation affirment `postgres` avec BYPASSRLS; variable de connexion non lue. Si exact, RLS n'isole pas les requêtes de ce rôle; il faut vérifier l'autorisation applicative et least privilege.

RLS activée sans policy est deny-by-default pour rôles soumis à RLS disposant de droits SQL, mais ce dépôt révoque en plus les grants Supabase `anon/authenticated`; les clients doivent passer par NestJS. Migration `SecurePublicSchemaRLS.down()` fait `GRANT ALL` à ces rôles et désactive RLS: rollback à risque critique de réouverture, ne pas exécuter.
