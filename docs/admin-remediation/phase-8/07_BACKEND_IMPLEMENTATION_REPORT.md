# Phase 8.2 — Rapport d'implémentation Backend admin

## Résumé

Une tranche lecture seule est implémentée sous `/api/v1/admin`, avec données TypeORM/API réelles et garde-fous serveur. Les contrôleurs exigent token Supabase validé par `AuthGuard`, rôle, permission spécifique et `aal2` (`MfaGuard`). Aucun mock ou résultat de succès fictif n'est utilisé.

### Compteurs

- **Routes HTTP admin créées : 4** — liste utilisateurs, détail utilisateur, liste corpus, liste sources juridiques.
- **Service métier existant réutilisé : 1** — `PublicApiService.listCorpora()`; le nouvel endpoint admin adapte son résultat à l'enveloppe paginée frontend.
- **Routes HTTP existantes réutilisées telles quelles : 0** — les quatre chemins admin sont nouveaux; l'endpoint public corpora `/api/v1/corpora` demeure inchangé.
- **Formes d'appels frontend encore sans endpoint : 45/49**, selon le décompte méthode/chemin de l'inventaire; plusieurs ressources sont externes/dérivées et ne devraient pas nécessairement devenir des CRUD.
- **Familles de ressources sans endpoint admin correspondant : 25/28**; users, corpora et legal-sources ont au moins une lecture admin.
- **Tests Backend exécutés : 30 suites, 148 tests réussis**; build Nest réussi après correction de typage.
- **Migrations ajoutées : 0**. Aucun accès ou changement base réelle.

## Routes créées

| Méthode / chemin | Permission / rôle | Source et comportement |
|---|---|---|
| `GET /api/v1/admin/users` | rôle admin, `users:read`, AAL2 | Projection paginée de `user`; recherche, filtre rôle et tri borné; jamais de sélection password |
| `GET /api/v1/admin/users/:id` | rôle admin, `users:read`, AAL2 | Projection publique par UUID; 404 si absent |
| `GET /api/v1/admin/corpora` | rôles admin/ai_engineer/data_manager/legal_expert, `datasets:read`, AAL2 | Agrégats existants et filtrés de `PublicApiService.listCorpora`; `{items,total,page,pageSize}` |
| `GET /api/v1/admin/legal-sources` | rôles admin/ai_engineer/data_manager/legal_expert, `legal:read`, AAL2 | Liste paginée des entités `LegalSource`; filtres source type et verification, recherche et tri allowlistés |

Les accès de lecture sont consignés via Nest Logger avec actor ID, action, ID ressource lorsqu'il s'agit d'un détail et date ISO. Les critères de recherche et données juridiques ne sont pas journalisés. Ce journal reste un flux applicatif : la persistance/rétention du collecteur de logs de l'environnement n'est pas démontrée et aucun historique durable en table n'existe.

## Limites fonctionnelles explicites

- L'entité `UserEntity` ne contient ni statut de compte ni dernière activité. La réponse les signale `unknown`/`null`; tout filtre de statut retourne HTTP 501, plutôt que prétendre filtrer. Le frontend propose invitation et suspension, non exposées par ces routes.
- Invitation exige un accès Supabase Auth Admin contrôlé côté serveur, non présent dans le service Supabase inspecté. Suspension/réactivation nécessite un état lifecycle et une propagation identité qui ne sont pas modélisés.
- Les journaux d'audit durables, documents/upload, analyses, conversations, notifications, paramètres, données ML/jobs, abonnements et métriques d'usage ne disposent pas de modèle ou source confirmée suffisant. Aucun endpoint placeholder n'a été ajouté.
- La liste corpus expose seulement les agrégats calculés par service existant; aucune action d'ingestion ou de réindexation.
- Les valeurs de statut source frontend `procedure`, `jurisprudence`, `decision`, `reference` ne sont pas dans l'enum SQL actuel; elles sont acceptées comme filtre mais donnent une liste vide. Aucun type légal n'est inventé.
- Les claims Supabase `app_metadata.permissions` doivent inclure les permissions demandées (`users:read`, `datasets:read`, `legal:read`). Leur configuration dans un projet Supabase réel n'a pas été vérifiée.

## Fichiers modifiés

- `backend/src/app.module.ts` — enregistre AdminModule.
- `backend/src/modules/public-api/public-api.module.ts` — exporte le service existant pour réutilisation Nest.
- `backend/src/modules/admin/admin.module.ts`, `admin.controller.ts`, `admin.service.ts`.
- `backend/src/modules/admin/dto/admin-list-query.dto.ts`, `interfaces/admin-responses.ts`.
- `backend/src/modules/admin/admin.service.spec.ts`, `admin.security.spec.ts`.

Aucun fichier Frontend, migration ou `.env` n'a été modifié.
