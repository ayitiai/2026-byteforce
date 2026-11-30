# Phase 8.6.4 — Écarts au contrat API

## Endpoints ajoutés conformément au registre

Les endpoints `GET /api/v1/admin/metrics/overview`, `GET /api/v1/admin/metrics/analytics`, `GET /api/v1/admin/activity` et `GET /api/v1/admin/audit-logs` suivent les chemins déjà consommés par le frontend. Aucun endpoint CRUD générique ni ressource simulée n'a été ajouté. Les permissions sont vérifiées côté NestJS à partir du principal créé après validation du token Supabase.

## Filtre utilisateur `status`

Le constat ancien `501` ne décrit pas le code backend actuel. Le filtre existe dans `AdminService`, la colonne existe dans `UserEntity` et une migration ajoute colonne et contrainte. La nouvelle `AdminUserListQueryDto` borne les valeurs de cet endpoint à `active`, `invited`, `suspended`; le contrôleur rejette un statut d'une autre ressource en 400. Le service frontend générique sait encoder les paramètres, mais la page `Users` ne déclare actuellement aucun filtre `status` et ne l'envoie pas. Cette étape ne modifie pas le frontend conformément à la restriction du brief. Le runtime reste conditionné à l'application vérifiée de la migration.

## Sémantique de dashboard limitée par les données disponibles

Le contrat d'interface attend `citationRate`, mais le schéma ne stocke pas de messages/réponses ou de plan. La valeur exposée est explicitement le pourcentage d'analyses récentes avec au moins une source liée dans `legal_analysis.sources`; elle ne prétend pas mesurer une formule Pro ou toutes les réponses assistant. `questionsByDocument` groupe les références effectivement présentes dans ces tableaux JSON. `activeUsers` repose sur `user.lastActive`; le code d'authentification observé ne met pas à jour ce champ à chaque requête. Ces limites peuvent produire un sous-comptage et doivent être résolues par un futur contrat analytique avant usage comme KPI produit.

## Contrats non implémentés

Pour 20 des 23 ressources initialement bloquées, aucune API de succès n'a été créée faute de modèle ou de fournisseur réel. Les endpoints attendus, les capacités proches réutilisables, les dépendances et l'état sont listés individuellement dans `11_BACKEND_RESOURCE_STATUS.csv`. Les routes existantes de recherche publique, de santé racine et de lecture des sources ne sont pas présentées comme des endpoints admin équivalents lorsqu'elles ne respectent pas le contrat.
