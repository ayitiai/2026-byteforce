# Phase 8 — Contrat API administratif cible (conception)

**Statut : proposition de conception, non implémentée.** NestJS reste la frontière publique. Toutes les routes ci-dessous vivent sous `/api/v1/admin`; aucun navigateur ne contacte PostgreSQL, Supabase Admin API ou FastAPI directement. Les ressources provenant d'un fournisseur restent derrière un service Nest injectable.

## Contrat transversal

- Authentification : `Authorization: Bearer <Supabase access token>`; Nest vérifie token/signature/expiry via l'intégration existante. Refuser 401 sans token; 403 rôle/permission/AAL insuffisant. Ne jamais prendre `role`, `ownerId` ou permission depuis le body.
- Permissions : commencer par les permissions déjà déclarées dans `frontend/src/admin/core/permissions.js`, mais serveur source d'autorité. MFA AAL2 via `MfaGuard` pour mutation privilège, décision corpus, upload/index, deploy/rollback, révocation session et paramètres de confidentialité/sécurité. Pas de rôle super-admin existant; ne pas en créer sans règle produit.
- Liste : `GET collection?page=1&pageSize=25&search=...&sort=createdAt&order=desc&filter=value`. Bornes recommandées: page >=1, pageSize 1..100, champs de tri allowlistés. Réponse `{items,total,page,pageSize}` (cohérente avec ListPage/mock client existant). Pas de SQL construit depuis noms de champs non allowlistés.
- Détail : `GET /:id`, 404 si absent ou hors périmètre; UUID validé par `ParseUUIDPipe` lorsque table UUID.
- Création : `201 Created`, réponse DTO publique, `Location` si ressource durable. Validation stricte DTO (whitelist, forbid unknown).
- Modification : `PATCH /:id`, réponse ressource mise à jour; 404 inexistant, 409 conflit/état concurrent.
- Suppression : réserver aux objets réellement supprimables; préférer archive/désactivation pour identité, sources, audit et versions juridiques. 204 pour suppression sans corps.
- Actions longues : `202 Accepted` `{jobId,status:'queued'}` et endpoint de statut; idempotency key exigée pour lancement facturable/non répétable. Actions de transition ont 409 si état invalide.
- Erreur cohérente cible : `{statusCode, code, message, requestId, details?}` sans stack, secret ou donnée juridique; erreurs attendues 400/401/403/404/409/422/429/503.
- Tous les GET et mutations sensibles audités avec actor vérifié, action, cible, horodatage, requestId et résultat; ne pas logger le contenu juridique.

## Ressources et verbes proposés

Le mapping exhaustif et états d'existant est [02_FRONTEND_BACKEND_MAPPING.csv](02_FRONTEND_BACKEND_MAPPING.csv). Opérations ciblées :

| Ressource | Contrat cible recommandé |
|---|---|
| metrics | GET `/metrics/overview`, `/metrics/analytics`; données calculées, lecture seule |
| activity | GET collection, lecture seule; projection audit/observability |
| users | GET collection/détail; POST `/invitations`; PATCH état/profil autorisé; POST `/:id/suspend`, `/:id/restore`; préférer désactivation à DELETE |
| subscriptions | GET collection/détail; mutations seulement si fournisseur de facturation et périmètre confirmé |
| models / model-versions | GET; POST registration si registry local requis; versions immuables |
| training-jobs | GET; POST lancement idempotent; POST `/:id/cancel` |
| experiments / evaluations | GET; POST lancement, 202 idempotent; résultat lecture seule |
| deployments | GET; POST déployer/rollback avec précondition version et 409 |
| corpora | GET; source existante `/api/v1/corpora` candidate à réutiliser si contrat compatible; endpoint admin seulement si métadonnées de contrôle nécessaires |
| datasets / documents | GET; POST dataset / upload document en multipart avec limites, scan, stockage privé; PATCH métadonnées; pas de DELETE physique par défaut |
| rag-runs | GET; POST `/rag-runs` (202), GET statut, annulation contrôlée |
| retrieval | POST `/retrieval/test` protégé, quotas et audit; n'écrit pas dans le corpus |
| vector-indexes | GET; POST `/:id/reindex` (202, idempotence) |
| legal-sources | GET; POST/PATCH métadonnées contrôlées; ne jamais supprimer silencieusement version citée |
| legal-reviews | GET; POST `/:id/decision` (approved/rejected/changes_requested), note obligatoire pour rejet; AAL2 |
| conversations / feedback | GET agrégats anonymisés; ne pas fournir contenu conversation par défaut |
| services / api-endpoints | GET état/metrics calculés; données de télémétrie, pas CRUD |
| security-events / audit-logs | GET seulement, pagination chronologique et filtre borné |
| sessions | GET; POST `/:id/revoke` si gestion de session serveur/fournisseur est définie |
| access-policies | GET état effectif seulement; modification via déploiement contrôlé, non par CRUD arbitraire |
| settings | GET/PATCH par section, schéma allowlist, audit/MFA; secrets jamais retournés |
| integrations | GET santé/config non sensible; mutation de secret hors UI ou via workflow dédié sécurisé |

Ce contrat ne crée aucune table/route. Les opérations marquées conditionnelles restent à valider par produit/sécurité avant implémentation.
