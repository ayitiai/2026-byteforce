# Roadmap de remédiation

## P0 — décider le produit et le contrat admin

1. Geler les actions UI qui suggèrent une persistance si backend absent (upload, suspend, configuration, audit, modèles). Les mocks écriture échouent déjà fermé; documenter cet état en non-démo.
2. Construire inventaire priorisé des capacités réellement voulues. Spécifier ressources, verbes, DTO, pagination et réponses, puis monter contrôleurs/services Nest dédiés sous API versionnée.
3. Raccorder d'abord utilisateurs/corpus si nécessaires : résoudre `/api/v1/admin/users` vs `/users`, couvrir invite/create/update/suspend; résoudre `/admin/corpora` vs `/api/v1/corpora` et permissions.

Critère : chaque route UI a contrat exact, route Nest, guard/RBAC serveur, service, modèle/table ou calcul observabilité documenté, tests négatifs (sans token, utilisateur standard) et E2E staging.

## P1 — source de rôles / données

4. Clarifier `app_metadata` versus tables `roles`/`user-role`; un seul mécanisme d'attribution/révocation, audit et tests de propagation claims.
5. Pour capacités retenues (journaux, settings, feedback, conversations, modèle, jobs, reviews), préciser si données sont tables, agrégats, API fournisseur ou hors périmètre. Ne pas créer toutes les tables UI sans besoin confirmé.
6. Ajouter upload seulement après endpoint privé, validation MIME/signature/limites, accès, scan, retention et suppression.

Critère : matrice trace chaque page → endpoint → service → entité/table/persistance externe, et aucune route admin ne repose sur le menu frontend comme contrôle.

## P1 — migrations / sécurité DB

7. En staging isolé, lire historique TypeORM et comparer schema; tester création vierge sur base jetable, index/FK/enum, et stratégie de backup/restore.
8. Valider rôle runtime, grants et contournement RLS; définir policies seulement si Supabase direct est prévu. Interdire rollback RLS qui réouvre grants sans procédure approuvée.

Critère : migration history concorde avec version publiée; test least-privilege démontre isolation; restauration prouvée. Aucune migration n'est exécutée dans cet audit.
