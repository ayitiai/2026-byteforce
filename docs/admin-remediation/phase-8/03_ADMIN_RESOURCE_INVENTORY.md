# Inventaire fonctionnel admin et méthode des comptes

Sources inspectées directement : `frontend/src/App.jsx`, `frontend/src/admin/navigation.js`, `AdminApp.jsx`, `AdminGuard.jsx`, `AdminShell.jsx`, les sept modules `features/*`, `core/resources.js`, hooks et pages. Les audits antérieurs ont été lus mais n'ont pas été utilisés comme preuve sans recoupement.

## Unités exactes

- **37 entrées de navigation React admin** dans `ADMIN_ROUTES`, incluant routes détail cachées. La config React Router racine ne porte qu'un montage `/admin/*`; `AdminApp` développe les 37 enfants. Cela ne signifie pas 37 appels API.
- **28 ressources** déclarées avec `createResource` dans les fichiers `features/*/api.js`.
- Le client générique expose 6 opérations réutilisables par ressource (GET liste/détail, POST create/action, PATCH, DELETE), mais elles ne sont pas toutes appelées par l'UI.
- **49 formes méthode/chemin utilisées** calculées par conventions de la bibliothèque : 27 GET collection (ListPage/hooks; metrics ne fait que GET item), 4 patterns GET ressource (user, model, dataset, settings) plus deux chemins de métriques fixes (`overview`, `analytics`), 8 POST create/upload, 1 PATCH settings, 7 POST actions. Ce total compte les templates et deux chemins fixes; ce n'est pas un manifeste OpenAPI et n'indique pas 49 handlers Nest uniques.
- **21 handlers route Nest** recensés par décorateurs HTTP : root 1, auth 1, users 5, public-api 6, legal-cases 8. Aucun controller admin.

## Pages et fonctions

| Section | Routes/pages | Fonctionnalités et ressources |
|---|---|---|
| Dashboard | `/`, `analytics`, `activity` | KPI, charts, corpus status, journal activité |
| Administration | `users`, `users/:id`, `roles`, `permissions`, `subscriptions` | liste/détail, invite/suspend, rôles/permissions calculés localement, abonnements |
| IA | `ai/models`, `ai/models/:id`, `ai/versions`, `ai/training`, `ai/experiments`, `ai/deployment`, `ai/evaluation` | modèles, versions, jobs, expériences, déploiement/rollback, évaluations |
| Connaissances | `knowledge/corpora`, `datasets`, `datasets/:id`, `documents`, `rag`, `indexes`, `sources`, `validation` | listes, formulaires, upload, reindex, test retrieval, décisions revue |
| Monitoring | `monitoring/conversations`, `feedback`, `health`, `api` | agrégats d'usage, feedback, santé, latence/erreurs |
| Sécurité | `security`, `sessions`, `audit`, `access` | événements, révocation, journaux, règles affichées |
| Configuration | `settings`, `settings/ai`, `settings/integrations`, `settings/notifications`, `settings/privacy`, `settings/retention` | GET/PATCH settings, lecture intégrations |

## Auth et données

`adminRequest` obtient access token, envoie Bearer, timeout 30 s, normalise erreurs. `USE_MOCKS` détourne les lectures vers fixtures; écritures refusées explicitement. Permission UI issues de `roleFromUser` et `PERMISSIONS`; contrôle serveur demeure requis. `ListPage` produit recherche/filtres/page/pageSize; tri n'est pas uniformément visible dans contrat.

## Correction de l'ancien taux

L'ancien 0% comparait des routes React `/admin/users` à des URLs Backend. Cette comparaison mélangeait deux namespaces. Le constat corrigé : 37 entrées navigation; 28 ressources; 49 formes d'appels; 21 handlers Nest toutes catégories; 0 controller admin avant Phase 8.2. Deux familles ont des endpoints Nest voisins à adapter (users, corpora); deux autres disposent de logique de service réutilisable (sources juridiques, recherche) sans endpoint admin. Le pourcentage de complétude globale n'est pas un ratio pertinent : une page peut seulement lire, afficher une donnée dérivée ou déléguer un service externe.

Répartition des 28 ressources selon les preuves : 16 `FRONTEND_ONLY`, 5 `PARTIAL`, 2 `REUSABLE`, 3 `DERIVED`, 2 `EXTERNAL`. Les deux familles réutilisables ont quatre handlers existants candidats (users GET liste/détail/DELETE et corpora GET); source/recherche fournissent en plus une logique de service. Seize domaines ne montrent ni endpoint ni service Backend métier correspondant. Cinq ont une partie de logique mais demandent une façade/contrat. Ce sont des catégories de maturité, pas un taux de raccordement global.

Attention : la liste Backend users exige la permission `users:list`; la permission frontend déclarée est `users:read` et `users:list` n'existe pas dans son catalogue. L'accès peut donc échouer même après adaptation de l'URL, sauf si les claims contiennent explicitement le droit attendu.
