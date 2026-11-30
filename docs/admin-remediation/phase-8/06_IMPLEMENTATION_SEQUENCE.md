# Séquence d'implémentation proposée

Ce plan est destiné aux phases suivantes; rien n'est modifié ici.

## Phase 8.2 — figer périmètre et contrat

1. Valider avec produit la liste des ressources réellement nécessaires; retirer du scope ou marquer externe/dérivé les vues de démonstration.
2. Fixer format pagination/réponse, erreurs, filtre/tri, codes HTTP et idempotence dans OpenAPI/DTO. Décider versionnement : contrôleur public utilise `/api/v1`, mais `users`, `legal-cases`, `auth` n'ont pas ce préfixe et aucun `setGlobalPrefix` n'est déclaré.
3. Décider stratégie RBAC entre Supabase `app_metadata` et tables `roles/user-role`; définir attribution/révocation et permissions granulaires en serveur.

## Phase 8.3 — vertical slice utilisateur/corpus

Fichiers candidats à modifier :

- Frontend: `frontend/src/admin/core/resources.js` si normalisation contrats requise; `features/administration/api.js`, `pages.jsx`, schemas; `features/knowledge/api.js` et corpus pages; tests `src/admin/core/resources.test.js` et tests UI.
- Backend: créer modules/contrôleurs/services/DTO admin sous `backend/src/modules` (nouveaux fichiers seulement après plan accepté); adapter `UsersController/UsersService` réutilisables; `PublicApiController/PublicApiService` pour corpora; `LegalSourceModule` pour source; auth/guards/decorators existants; `AppModule` pour registration.
- Tests: controller/service unitaires, DTO, permissions (401/403/AAL2), E2E HTTP avec DB de test.

Critère: route admin utilisateurs lister/détail et corpus read-only renvoient contrat défini, frontend consomme réponse réelle; compte standard/non authentifié rejetés.

## Phase 8.4 — admin data & lifecycle

Réaliser seulement capacités priorisées : ingestion documents/jobs et reviews juridiques, modèle/experiments/deployment, sessions/audit/settings. Pour chaque capacité, Nest reste façade; déléguer à storage/AI/Supabase provider via service. Ajouter entité/migration uniquement si preuve que donnée est propriété de JuriPredict et doit être durable.

Critère: chaque page est classée connected/reusable/partial/external/derived/not required; toute mutation est persistée par système propriétaire et auditable.

## Phase 8.5 — intégration staging

Déployer environnement privé, Supabase test, PostgreSQL jetable/staging explicitement autorisé. Vérifier claims, AAL2 sur chaque mutation sensible, pagination, conflits, rate limits, observability et upload. Exécuter migration show en lecture seule et comparer schema; ne lancer aucune migration sans plan d'approbation distinct.

Critère final: matrice CSV sans UNKNOWN non résolu pour le scope de lancement; E2E prouve refus anonymous/user standard et succès admin; état migration déclaré depuis DB test, séparé des fichiers présents.
