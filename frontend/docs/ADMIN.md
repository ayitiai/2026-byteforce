# JuriPredict AI Control Center

Interface d'administration de la plateforme, servie sur `/admin`. Ce document s'adresse aux développeurs frontend et à l'équipe backend : il décrit l'architecture, les règles de sécurité, le contrat d'API à implémenter et le déploiement.

Ce dépôt ne contient que l'interface. **Aucune opération (entraînement, déploiement, indexation, gestion des comptes) n'existe tant que le backend décrit ici n'est pas livré.**

## 1. Lancer l'interface en local

```bash
npm run dev          # puis http://localhost:5173/admin
```

Sans Supabase configuré, le serveur de développement ouvre un accès de démonstration : un sélecteur « Rôle simulé » permet d'essayer chaque rôle. Cet accès dépend de `import.meta.env.DEV` : un build de production ne peut pas l'activer et affiche « Control Center indisponible ».

| Variable | Rôle |
| --- | --- |
| `VITE_USE_MOCKS` | Exactement `true` (et jamais en production) : lectures sur les données fictives de `src/admin/mocks/`, écritures refusées, bandeau de démonstration. Toute autre valeur : tout passe par l'API. |
| `VITE_API_BASE_URL` | Base de l'API. Les routes admin sont sous `/api/v1/admin`. |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Authentification. La clé `anon` est publique par conception. |
| `VITE_ADMIN_REQUIRE_MFA` | Double authentification obligatoire, sauf si la valeur est `false`. À laisser actif en production. |

Ne jamais placer de clé `service_role`, de clé de modèle ou de secret dans une variable `VITE_*` : ces valeurs sont publiques dans le navigateur.

## 2. Architecture

```text
src/admin/
  AdminApp.jsx        racine, thème, routes protégées par permission
  AdminGuard.jsx      connexion, rôle, double authentification
  AdminShell.jsx      barre latérale, tiroir mobile, bandeau de démonstration
  navigation.js       source unique de la structure : menu + routes
  core/               permissions, accès, client API, hooks de requêtes
  ui/                 tableaux, formulaires, graphiques, états de chargement et d'erreur
  mocks/              données fictives, isolées et chargées à la demande
  features/<module>/  api.js, schemas.js (Zod), hooks.js, pages.jsx
```

Tout le module est chargé à la demande : il ne pèse pas sur le site public.

**Ajouter une page :** exporter le composant depuis `features/<module>/pages.jsx`, puis ajouter une entrée dans `navigation.js` avec son chemin, son libellé, son icône et sa permission. `hidden: true` crée une route sans entrée de menu. Le menu, la route et le contrôle de permission en découlent.

**Ajouter une ressource :** `createResource('nom')` dans le `api.js` du module, puis `ListPage`, `FormDialogButton` et `ActionButton`. Les composants n'appellent jamais `fetch`.

Choix techniques : JavaScript comme le reste du projet (pas de TypeScript), composants `components/ui/` existants plutôt que shadcn/ui, et `useT` de `lib/i18n.js` plutôt qu'i18next. Les textes du Control Center sont en français : une chaîne sans traduction retombe sur le français.

## 3. Sécurité

**Le frontend ne protège rien.** Masquer un bouton ou une route ne sert qu'à l'ergonomie. Le backend doit vérifier le jeton et la permission à chaque requête.

Exigences pour le backend :

1. Valider le JWT Supabase de l'en-tête `Authorization: Bearer <token>` sur chaque route `/api/v1/admin/*`.
2. Lire le rôle dans `app_metadata.role`, jamais dans `user_metadata`, que l'utilisateur peut modifier.
3. Appliquer la matrice de la section 4 côté serveur. Réponses : `401` sans jeton valide, `403` sans permission.
4. Exiger `aal: "aal2"` dans le jeton pour les routes admin : le contrôle de double authentification de l'interface n'est pas suffisant seul.
5. Écrire dans les journaux d'audit toute opération d'écriture.
6. Restreindre CORS aux origines de l'application.

Attribution d'un rôle (côté serveur uniquement, avec la clé `service_role`) :

```js
await supabase.auth.admin.updateUserById(userId, { app_metadata: { role: 'admin' } })
```

Rôles reconnus : `admin`, `ai_engineer`, `data_manager`, `legal_expert`. Un compte sans rôle reconnu reçoit « Accès refusé ». Les utilisateurs habituels de l'assistant n'ont pas de rôle.

**Pas d'opération simulée.** En mode démonstration, toute écriture lève `BackendNotConnectedError` sans requête réseau, et l'interface affiche « Mode démonstration ». Un message de réussite n'apparaît qu'après acceptation par l'API, et indique que la demande a été envoyée, pas que l'opération a abouti. L'état d'une tâche vient ensuite de l'API.

## 4. Rôles et permissions

La matrice de référence est dans [src/admin/core/permissions.js](../src/admin/core/permissions.js). Elle doit être reproduite côté serveur.

| Permission | admin | ai_engineer | data_manager | legal_expert |
| --- | :-: | :-: | :-: | :-: |
| `dashboard:read` | ✓ | ✓ | ✓ | ✓ |
| `users:read`, `users:write`, `roles:write` | ✓ | | | |
| `subscriptions:read` | ✓ | | | |
| `models:read` | ✓ | ✓ | ✓ | |
| `models:write`, `training:run`, `deployment:run`, `evaluation:run` | ✓ | ✓ | | |
| `datasets:read` | ✓ | ✓ | ✓ | ✓ |
| `datasets:write` | ✓ | | ✓ | |
| `rag:run` | ✓ | ✓ | ✓ | |
| `legal:read` | ✓ | ✓ | ✓ | ✓ |
| `legal:validate` | ✓ | | | ✓ |
| `monitoring:read` | ✓ | ✓ | ✓ | |
| `security:read`, `security:write` | ✓ | | | |
| `settings:read` | ✓ | ✓ | | |
| `settings:write` | ✓ | | | |

## 5. Contrat d'API attendu

Toutes les routes sont sous `/api/v1/admin`. Ce contrat a été **proposé** à partir des besoins de l'interface, et il doit être validé avec l'équipe backend.

**Routes implémentées par le backend** (détail et permissions : `backend/docs/API_REFERENCE.md`) :
- `users` (lecture) ;
- `corpora`, `legal-sources`, `metrics/*`, `activity`, `audit-logs` ;
- **pilotage du RAG et des LLM** :
  - `models` (lecture) ;
  - `settings/ai` (lecture, `PATCH` admin avec double authentification) ;
  - `retrieval/test` ;
  - `evaluations` (liste et `POST` de benchmarks réels).

Les autres routes du tableau ci-dessous n'existent pas encore : l'interface affiche alors le message 404 du serveur.

**Permissions explicites.** L'API exige la permission dans `app_metadata.permissions` (liste explicite) en plus du rôle dans `app_metadata.role`. Un compte qui n'a que le rôle voit le menu, mais reçoit 403 de l'API.

### Conventions

**Listes :** `GET /{ressource}?page=1&pageSize=10&search=texte&<filtre>=valeur`

```json
{ "items": [{ "id": "…" }], "total": 42, "page": 1, "pageSize": 10 }
```

**Erreurs :** code HTTP et, si possible, `{ "detail": "Message en français." }`, affiché tel quel. `401`, `403`, `404` et `429` ont un message par défaut.

**Tâches longues :** répondre `202` avec l'identifiant et l'état réel de la tâche. L'interface recharge la liste et affiche l'état renvoyé ; elle ne déduit jamais une réussite.

**Statuts reconnus :** `active`, `healthy`, `completed`, `deployed`, `approved`, `verified`, `indexed`, `configured`, `running`, `queued`, `pending`, `degraded`, `changes_requested`, `unverified`, `invited`, `failed`, `down`, `rejected`, `suspended`, `revoked`, `draft`, `archived`, `rolled_back`, `not_configured`.

### Routes

| Ressource | Lecture | Écriture | Permission d'écriture |
| --- | --- | --- | --- |
| `users` | liste, détail | `POST`, `POST /{id}/suspend` | `users:write` |
| `subscriptions` | liste | | |
| `models` | liste, détail | `POST` | `models:write` |
| `model-versions` | liste (filtre `modelId`) | | |
| `training-jobs` | liste | `POST`, `POST /{id}/cancel` | `training:run` |
| `experiments` | liste | | |
| `deployments` | liste | `POST`, `POST /{id}/rollback` | `deployment:run` |
| `evaluations` | liste | `POST` | `evaluation:run` |
| `corpora` | liste (filtre `status`) : `id`, `label`, `description`, `documentType`, `documents`, `indexStatus`, `status`, `lastSyncedAt` | aucune pour l'instant (synchronisation, réindexation et suppression à définir) | |
| `datasets` | liste, détail | `POST` | `datasets:write` |
| `documents` | liste | `POST` multipart (`file` + champs) | `datasets:write` |
| `rag-runs` | liste | `POST` | `rag:run` |
| `retrieval` | | `POST /test` | `rag:run` |
| `vector-indexes` | liste | `POST /{id}/reindex` | `rag:run` |
| `legal-sources` | liste | | |
| `legal-reviews` | liste | `POST /{id}/decision` | `legal:validate` |
| `conversations`, `feedback`, `services`, `api-endpoints` | liste | | |
| `security-events`, `audit-logs`, `access-policies` | liste | | |
| `sessions` | liste | `POST /{id}/revoke` | `security:write` |
| `integrations` | liste | | |
| `activity` | liste | | |
| `metrics/overview`, `metrics/analytics` | objet | | |
| `settings/{general,ai,notifications,privacy,retention}` | objet | `PATCH` | `settings:write` |

La forme exacte des objets correspond aux enregistrements de [src/admin/mocks/index.js](../src/admin/mocks/index.js) et aux schémas Zod des `features/*/schemas.js`. Les intégrations n'exposent jamais de clé : seulement leur nom et leur état.

## 6. Tests

```bash
npm test                               # permissions, client API, garde d'accès, validation
npx playwright test e2e/admin.spec.js  # parcours réels contre une API interceptée, bureau et mobile
```

Les tests e2e tournent avec `VITE_USE_MOCKS=false` : ils couvrent le vrai client API (erreurs, confirmations, restrictions par rôle).

Non couvert à ce jour : la connexion et la double authentification contre un vrai projet Supabase (testées avec des services simulés seulement), et tout appel à un backend réel.

## 7. Déploiement

La cible reste Vercel ; `vercel.json` renvoie déjà toutes les routes vers l'application.

1. Dans Supabase, activer la double authentification TOTP et configurer les URL de redirection.
2. Attribuer le premier rôle `admin` côté serveur (section 3).
3. Déployer le backend avec les exigences de la section 3.
4. Dans Vercel, définir `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` et `VITE_USE_MOCKS=false`. Ne pas définir `VITE_ADMIN_REQUIRE_MFA=false`.
5. Vérifier qu'un compte sans rôle reçoit « Accès refusé », et qu'une requête directe à l'API sans permission reçoit `403`.

Quand `VITE_USE_MOCKS` vaut exactement `true` en développement local, un administrateur connecté voit des données fictives, signalées par le bandeau, et aucune action n'est exécutée. Un build de production ignore cette valeur : les données fictives ne peuvent pas y être publiées.
