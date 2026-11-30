# Phase 8.6.4 — Implémentation des ressources backend admin

Date : 28 novembre 2026. Vérification du registre Phase 8.5, du frontend existant et des contrôleurs, services, entités, migrations et tests NestJS. Aucun fichier `.env` n'a été lu; aucun service distant n'a été contacté; le frontend n'a pas été modifié.

## Résultat

Le registre contient 23 ressources `BLOCKED`. Trois disposent maintenant d'une implémentation Nest raccordée au code frontend existant : `metrics`, `activity` et `audit-logs`. La campagne PostgreSQL isolée a réussi sur un cluster temporaire PostgreSQL 18.7 : migrations, validation du schéma, RLS, et E2E avec fixtures persistées. Elles sont donc **IMPLEMENTED** pour le code et l'environnement isolé. Staging et production restent non vérifiés. Les 20 autres restent bloquées faute de modèle de persistance, de worker, de fournisseur ou de contrat métier vérifié.

Comptage parmi les 23 initialement bloquées : **3 IMPLEMENTED, 0 PARTIALLY_IMPLEMENTED, 20 BLOCKED**. (Les trois ressources précédemment `CONNECTED_BUT_NOT_TESTED`, `users`, `corpora`, `legal-sources`, ne font pas partie de ce décompte.) La ressource `access-policies` est l'unique ressource initialement partielle; `sessions` reste une dépendance externe.

## Lot A — Mesures et activité

### `metrics`

- Endpoints : `GET /api/v1/admin/metrics/overview`, `GET /api/v1/admin/metrics/analytics`.
- Frontend réutilisé : `metricsApi` utilise déjà `GET /metrics/overview` et `/metrics/analytics` via `useResourceItem`.
- Contrôleur/service créés : handlers `AdminController` et agrégations dans `AdminService`.
- Données : requêtes SQL agrégées sur `public.user`, `public.legal_analysis`, `public.legal_case`, `public.legal_source`; aucune table ou donnée en mémoire ajoutée.
- Permissions : AuthGuard, rôles `admin`, `ai_engineer`, `data_manager`, `legal_expert`, permission `dashboard:read`. Pas d'AAL2 pour ces lectures de faible risque, en cohérence avec la Phase 8.6.1.
- Validation : pas de paramètres de requête pour ces deux GET.
- Limites de sémantique : `activeUsers` compte les `lastActive` des 30 derniers jours; si l'application n'entretient pas ce champ, la valeur pourra être sous-comptée. `questions` compte les analyses créées sur 30 jours. `citationRate` est la part de ces lignes d'analyse dont `sources` contient au moins une entrée, faute de table de conversations/réponses ou de plan d'abonnement. `pendingReviews` compte les sources juridiques avec `verificationStatus='pending'`. La série analytique des documents compte les références `sources[].titre`; ce n'est pas une mesure de toutes les questions par document.
- Statut : **IMPLEMENTED** selon les critères locaux : service, endpoint, autorisation et données calculées validés par E2E PostgreSQL. L'environnement de déploiement reste à vérifier.

### `activity`

- Endpoint : `GET /api/v1/admin/activity` avec pagination `page`, `pageSize`.
- Frontend réutilisé : `activityApi` et la page Activity font déjà un GET de collection.
- Persistance : lecture paginée de `admin_audit_log`; projection limitée à acteur (UUID), action et date, sans identifiant de ressource.
- Permissions : AuthGuard, rôles admin autorisés au tableau de bord, `dashboard:read`; aucune permission fournie par le navigateur n'est considérée comme autorité.
- Statut : **IMPLEMENTED** selon les critères locaux : pagination, lecture et événement d'audit vérifiés par E2E PostgreSQL. L'environnement de déploiement reste à vérifier.

## Lot E — Journaux d'audit

### `audit-logs`

- Endpoint : `GET /api/v1/admin/audit-logs` avec pagination `page`, `pageSize`.
- Frontend réutilisé : `auditLogsApi` préexistant attend cette collection.
- Persistance : lecture de l'entité/table `AdminAuditLog` avec ID d'événement, acteur UUID, action, type/ID de ressource et date. Le GET est journalisé après la lecture avec l'acteur vérifié; aucune lecture ni mutation de rôle n'est offerte.
- Permissions : AuthGuard, rôle `admin`, `security:read`, AAL2 exigé via MfaGuard, selon la règle des journaux sensibles.
- Statut : **IMPLEMENTED** selon les critères locaux : persistance, projection détaillée, refus AAL1/rôle standard et écriture de consultation testés sur PostgreSQL isolé. L'environnement de déploiement reste à vérifier.

## Vérification du filtre utilisateur `status`

L'état observé est précis :

1. Frontend : `usersApi` utilise le helper partagé `createResource`, dont `list(params)` sérialise des paramètres de query.
2. Transmission de `status` : le composant `Users` ne déclare actuellement qu'un filtre `role`; il ne transmet donc pas `status` depuis l'interface.
3. Contrôleur : `GET /api/v1/admin/users` accepte une query DTO.
4. DTO : nouvelle `AdminUserListQueryDto` restreint les statuts à `active`, `invited`, `suspended`; `status=approved` est rejeté en 400.
5. Service : la requête ajoute `user.status = :status` pour une valeur acceptée.
6. Schéma : `UserEntity.status` existe; migration `1794877000000-AdminAccountLifecycleAndAudit.ts` ajoute la colonne et le CHECK correspondant.
7. Tests : le service vérifie le prédicat SQL, le DTO valide les trois statuts et rejette les statuts d'autres collections; le test contrôleur vérifie le 400 pour `approved`.

Le commentaire historique du composant frontend qui cite un endpoint `501` est désormais contredit par le backend. Conformément à la restriction de ne pas modifier le frontend dans cette phase, le composant n'a pas été changé; il n'affiche toujours pas de filtre status. La fonctionnalité de filtre serveur est **PARTIALLY_IMPLEMENTED** jusqu'à migration et vérification de bout en bout.

## Ressources restantes — décisions par modèle

Les 20 raisons précises et endpoints attendus sont inscrits une par une dans `11_BACKEND_RESOURCE_STATUS.csv`. Les routes ne sont pas simulées : les ressources sans persistance ou adaptateur réel restent en 404. Pour lancer le prochain lot, les dépendances nécessitent des décisions produit et/ou des schémas/fournisseurs dédiés.

## Dépendances opérationnelles

Les lectures ajoutées ne créent aucune migration. Elles supposent que les migrations de Phase 8.6.2, y compris la table `admin_audit_log` et les tables analyses/sources, sont appliquées dans l'environnement exécutant Nest. Le rôle PostgreSQL runtime et ses grants de déploiement restent à vérifier. Le contournement Windows du lancement `pg_ctl` est documenté en Phase 8.6.2B; voir `27_WINDOWS_POSTGRES_DIAGNOSTIC.md` et `30_ADMIN_POSTGRES_E2E_RESULTS.md`.
