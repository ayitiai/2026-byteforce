# Phase 8.3 — Rapport RLS et contrôles d’accès

## État observé

Les migrations TypeORM activent RLS sur les tables de l’application et révoquent les accès `anon`/`authenticated`. Les tables couvertes par les migrations existantes sont `user`, `user-role`, `roles`, `legal_case`, `legal_case_revision`, `legal_source`, `legal_source_chunk`, `legal_analysis` et `legal_action_step` (la migration TypeORM `migrations` est également incluse dans la migration RLS initiale). Aucune instruction `CREATE POLICY` n’a été trouvée : le comportement est deny-by-default pour les rôles PostgREST sans privilège.

La Phase 8.3 ajoute RLS à `public.admin_audit_log` et révoque les privilèges de `PUBLIC`, `anon` et `authenticated`. **Policies ajoutées : 0. Policies testées contre PostgreSQL : 0.** Aucune policy permissive n’est nécessaire pour les écrans admin, qui doivent passer par l’API Nest authentifiée et autorisée.

## Limite du rôle backend

Les commentaires historiques décrivent une connexion SQL backend sous `postgres` avec `BYPASSRLS`, mais le rôle effectif ne peut être confirmé sans inspecter l’environnement de déploiement. Si le rôle contourne RLS, RLS ne restreint pas les requêtes TypeORM. Si le rôle n’a pas les privilèges de table requis, la nouvelle écriture d’audit peut échouer. La configuration actuelle ne précise pas une séparation vérifiée entre rôle de migration et rôle runtime à moindre privilège.

Avant déploiement, vérifier le rôle de connexion sans afficher ses secrets; lui accorder seulement les opérations requises par les modules Nest. Conserver les contrôles `AuthGuard`, `RolesGuard`, `PermissionsGuard` et `MfaGuard` dans le chemin API. Ne jamais baser une autorisation admin sur `user.role`, `user.status`, `user.UserRole` ou un champ client : les rôles et permissions serveur actuels viennent des claims Supabase vérifiés dans `app_metadata`.

## Identité et propriété

- `auth.users` est l’identité Supabase; la table applicative `public.user` est un profil local sans FK Supabase démontrée.
- Les tables `roles`/`user-role` coexistent avec la colonne `user.UserRole`, mais les guards Nest s’appuient sur les claims signés. Cette duplication n’est pas résolue par la migration.
- `admin_audit_log.actorId` enregistre le `sub` vérifié sans FK vers le profil local. L’entrée survit donc à la suppression du profil et ne présuppose pas une synchronisation d’identités.
- Le ledger ne stocke ni email, token, recherche, récit, payload API ni données juridiques. Il conserve l’action, le type et l’identifiant de ressource, l’acteur et l’heure.
- La table n’est pas immuable face au propriétaire/administrateur PostgreSQL; ce n’est pas un journal WORM ni une preuve réglementaire à elle seule.

## Tests et décompte requis

| Mesure | Résultat |
|---|---:|
| Policies ajoutées par Phase 8.3 | 0 |
| Policies RLS existantes déclarées par `CREATE POLICY` | 0 |
| Policies testées avec rôles PostgreSQL non privilégiés | 0 |
| Assertions unitaires de migration avec QueryRunner mock | 2 tests |
| Migrations réellement appliquées dans un environnement vérifié | 0 |
| Migration dont l’application reste non vérifiée | 1 nouvelle (et 7 existantes dont l’historique réel reste inaccessible) |

Les tests unitaires vérifient que la migration active RLS, retire les privilèges clients et ne crée aucune policy permissive, ainsi que le rollback défini. Ils ne testent pas le moteur PostgreSQL, le bypass RLS, les grants effectifs ou l’isolation des rôles. Aucun environnement PostgreSQL/Supabase vérifié n’était disponible; aucun résultat d’application ou de test RLS réel n’est revendiqué.
