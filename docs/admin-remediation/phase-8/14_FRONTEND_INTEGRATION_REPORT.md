# Phase 8.4 — Rapport d’intégration API du frontend

Date : 28 novembre 2026  
Périmètre : Control Center React (`frontend/src/admin`), selon le contrat et l’inventaire backend de la phase 8.

## Résultat

Le frontend possède un client d’administration centralisé dans `frontend/src/admin/core/resources.js`. Il préfixe les requêtes par `/api/v1/admin`, obtient le jeton de session Supabase par le mécanisme existant, envoie `Authorization: Bearer`, sérialise les corps JSON ou multipart, normalise les erreurs HTTP/réseau, applique un délai maximal et transmet l’annulation des requêtes de lecture. Le mécanisme `getAccessToken()` renouvelle une session proche de son expiration; l’absence ou l’échec de renouvellement devient une erreur 401 visible.

Les données d’administration ne passent plus par les jeux de démonstration. Les quatre familles de routes backend documentées dans l’inventaire sont utilisées : utilisateurs (liste et détail), corpus et sources juridiques (listes). Recherche, filtres pris en charge et pagination des tableaux sont transmis au serveur. Les requêtes de liste sont annulées à leur remplacement via React Query. Les états de chargement, erreur, nouvelle tentative et résultat vide sont gérés par les composants partagés. Les erreurs 401, 403 et 404 restent explicites.

### Couverture chiffrée

- Routes React d’administration : **37** au total, dont **34** entrées visibles dans la navigation et **3** routes de détail masquées.
- Ressources du mapping phase 8.3 : **28**.
- Ressources reliées à un endpoint présent dans l’inventaire : **3 familles / 4 opérations de lecture** (`users` liste+détail, `corpora` liste, `legal-sources` liste).
- Pages intégrées : **4** (`Utilisateurs`, `Détail utilisateur`, `Corpus`, `Sources juridiques`). `Vue d’ensemble` est **partielle** : la section corpus est réelle, mais ses métriques ne disposent pas d’endpoint.
- Ressources bloquées par absence d’endpoint correspondant : **25** des 28 familles du mapping. En plus, les trois écritures utilisateurs (création/invitation, modification et suppression) n’existent pas dans l’inventaire : **28 capacités API bloquées** au total selon ce décompte.

## Correspondance et limites

Le détail route par route est livré dans [15_FRONTEND_API_MAPPING.csv](15_FRONTEND_API_MAPPING.csv). Le backend n’offre que des lectures pour les ressources utilisateurs, corpus et sources juridiques. Les formulaires et actions d’autres ressources ne peuvent donc pas être déclarés fonctionnels : leurs appels atteignent le client API réel et affichent l’erreur du serveur, sans succès simulé. Les mutations utilisateurs ne sont pas proposées dans les vues intégrées.

Les statistiques du tableau de bord et d’analytique, l’activité, ainsi que les autres collections restent bloquées faute de route correspondante. Le front ne les remplace pas par des métriques de démonstration. Les jeux de données de `admin/mocks` ne sont plus référencés par le client d’administration.

L’inventaire indique que le filtre utilisateur `status` renvoie `501`, tandis que le `AdminService` consulté contient actuellement un filtre `status`. Par prudence, le filtre a été retiré de l’écran; la colonne de statut issue de la réponse backend reste affichée. Il faut harmoniser l’inventaire et le backend avant de réexposer ce filtre.

Les permissions affichées dans React ne sont que des protections de navigation. Le contrôleur Nest applique `AuthGuard`, `RolesGuard`, `PermissionsGuard` et `MfaGuard`. Les pages ne convertissent pas un refus serveur en contenu vide.

## Authentification et sécurité

- Le jeton vient de la session utilisateur Supabase; le renouvellement proche de l’expiration est pris en charge par `getAccessToken()`.
- Sans jeton, aucune requête n’est envoyée et le client renvoie une erreur 401.
- Les messages 401/403/404 sont normalisés et présentés par les panneaux d’erreur partagés.
- Les requêtes d’administration ne lisent pas les clés privées et ne font pas d’appel métier direct à PostgreSQL, Supabase Admin ou FastAPI.
- La configuration de production désactive les mocks; le client d’administration ne les utilise dans aucun environnement.

## Tests et construction

Les tests automatisés et la construction sont consignés dans [16_FRONTEND_TEST_EVIDENCE.md](16_FRONTEND_TEST_EVIDENCE.md). Aucun test d’intégration réel contre un backend de test n’a été exécuté, car aucun backend de test n’est configuré dans ce dépôt.

