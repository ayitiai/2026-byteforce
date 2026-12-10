# JuriPredict — Architecture d'authentification, de session et d'autorisation

État constaté le 8 décembre 2026 sur la branche `fix/jury-p0` (code) et sur les
services en ligne (Vercel, Render, Supabase). Ce document décrit ce qui existe ;
les défauts et corrections sont dans [JURIPREDICT_SECURITY_AUDIT.md](JURIPREDICT_SECURITY_AUDIT.md)
et [JURIPREDICT_SECURITY_REMEDIATION_REPORT.md](JURIPREDICT_SECURITY_REMEDIATION_REPORT.md).

## 1. Vue d'ensemble et frontières de confiance

```text
Navigateur (React, Vercel)
  │  ① Supabase Auth (PKCE) : e-mail/mot de passe, Google ; session dans le stockage du navigateur
  │  ② Authorization: Bearer <access_token Supabase>   (HTTPS, CORS limité à l'origine Vercel)
  ▼
API NestJS (Render)  ── frontière 1 : AuthGuard (getUser + getClaims), RolesGuard, PermissionsGuard, MfaGuard
  │  ③ TypeORM, utilisateur PostgreSQL du backend          ── frontière 2 : base privée au backend
  ├────────► Supabase PostgreSQL (schémas public, demo : RLS actif, aucun droit pour anon / authenticated)
  │  ④ Authorization: Bearer <AI_ENGINE_SERVICE_TOKEN>      ── frontière 3 : jeton de service, liste d'hôtes
  ▼
Moteur IA FastAPI (pod RunPod) — routes /internal/v1/* ; /healthz seule route publique ; pas de docs
  └─ ⑤ (optionnel) API Claude (Anthropic), clé côté serveur uniquement
```

| Question | Réponse |
|---|---|
| Où l'utilisateur s'authentifie | Supabase Auth, depuis le navigateur (`frontend/src/services/auth.js`, flux PKCE). |
| Où les jetons sont émis | Supabase (jeton d'accès JWT + jeton de rafraîchissement). |
| Où ils sont stockés | Dans le stockage local du navigateur, géré par `@supabase/supabase-js` (`persistSession: true`). Pas de cookie HttpOnly : un script injecté pourrait les lire, d'où la CSP bloquante (SEC-02). |
| Où ils sont rafraîchis | Par `supabase-js` (rafraîchissement automatique) et par `getAccessToken()` avant chaque appel, 30 s avant expiration. |
| Où la session est validée | Backend, `AuthGuard` → `AuthService.validateToken` : `auth.getUser(token)` (vérification côté serveur Supabase, couvre la révocation) **et** `auth.getClaims(token)` (signature et expiration du JWT) ; les deux `sub` doivent concorder. |
| Où les droits sont évalués | Backend : `RolesGuard` (`@Roles`), `PermissionsGuard` (`@Permissions`), `MfaGuard` (`@RequireAal2`), propriété des ressources dans les services (`legal-case`). Le frontend masque seulement l'interface. |
| Où la MFA est exigée | `MfaGuard` sur les routes marquées `@RequireAal2` ; le niveau `aal` vient des claims vérifiés, jamais du client. |
| Qui détient des secrets privilégiés | Backend (Render) : identifiants PostgreSQL, clé anonyme Supabase, jeton de service du moteur, clés Lambbi / OpenAI / Anthropic. Moteur (RunPod) : jeton de service, clé Anthropic. Le frontend n'a que l'URL et la clé anonyme Supabase (publiques par conception). Aucune clé `service_role` n'est utilisée par le code. |

## 2. Inscription et connexion

- **Inscription** : `supabase.auth.signUp` depuis le navigateur, avec `emailRedirectTo` vers `/auth/callback`. Le profil saisi va dans `user_metadata` (modifiable par l'utilisateur, utilisé seulement pour l'affichage). Aucun rôle ne peut être choisi : les rôles vivent dans `app_metadata`, que seul le serveur Supabase écrit.
- **Connexion** : e-mail/mot de passe ou Google (OAuth, PKCE, `redirectTo` vers `/auth/callback`). La destination après connexion passe par `safeNext()` (chemins internes uniquement : pas de redirection ouverte).
- **Route backend `POST /auth/login`** : relais de `signInWithPassword`, non utilisé par le frontend, limité à 10 requêtes/min ; depuis SEC-05, il utilise un client Supabase isolé par appel.

- **Mot de passe oublié** : `/mot-de-passe-oublie` envoie un lien Supabase qui revient par `/auth/callback?next=/nouveau-mot-de-passe`. Le message ne révèle jamais si le compte existe. Le formulaire du nouveau mot de passe ne s'ouvre qu'après l'événement `PASSWORD_RECOVERY` de Supabase (une session ordinaire ne suffit pas ; contrôle d'interface, côté navigateur), demande le second facteur si le compte en a un, puis ferme les autres sessions. Le lien doit être ouvert dans le navigateur qui l'a demandé (PKCE). **À configurer dans Supabase** : autoriser `/auth/callback` (avec paramètres) dans les URL de redirection et vérifier l'envoi des courriels. Non testé avec un vrai courriel.

## 3. Cycle de vie de la session

| Étape | Comportement |
|---|---|
| Création | Événement Supabase `SIGNED_IN` ; `watchSession` (App.jsx) alimente `useSession` et, depuis SEC-03, associe les données locales au compte (`claimLocalDataFor`). |
| Restauration après rechargement | `supabase.auth.getSession()` au démarrage. |
| Rafraîchissement | Automatique (`supabase-js`) ; échec → session nulle → l'API renvoie 401 → message « Votre session a expiré… ». La rotation et la détection de réutilisation des jetons de rafraîchissement sont des réglages du projet Supabase (non vérifiés, voir la matrice de tests). |
| Expiration | Jeton expiré ou révoqué → 401 du backend (vérifié en ligne). |
| Déconnexion | `supabase.auth.signOut()` (portée globale par défaut : révoque les jetons de rafraîchissement du compte), arrêt des requêtes en cours, effacement des conversations et de la bibliothèque locales (`purgePersonalData`). |
| Changement de compte sur le même appareil | Depuis SEC-03 : si un autre compte se connecte, les données locales de l'ancien compte sont effacées avant affichage. |

## 4. Rôles et permissions

Rôles et permissions viennent de `app_metadata.roles` / `app_metadata.role` et
`app_metadata.permissions` du JWT validé (`AuthGuard`). Matrice du backend :

| Route | Rôles | Permission | AAL2 |
|---|---|---|---|
| `GET /users/me`, `PATCH /users/me` (prénom, nom seulement) | tout utilisateur connecté | — | non |
| `GET /users`, `GET /users/:id`, `DELETE /users/:id` | admin | `users:list` / `users:read` / `users:delete` | **oui** |
| `GET /api/v1/admin/users[/:id]`, `GET /api/v1/admin/audit-logs` | admin | `users:read` / `security:read` | **oui** |
| `PATCH /api/v1/admin/settings/ai` | admin | `settings:write` | **oui** |
| `POST /api/v1/admin/evaluations` | admin, ai_engineer | `evaluation:run` | **oui** |
| `GET /api/v1/admin/corpora`, `legal-sources`, `metrics/*`, `activity` | admin, ai_engineer, data_manager, legal_expert | `datasets:read` / `legal:read` / `dashboard:read` | non |
| `GET /api/v1/admin/models[/:id]`, `evaluations`, `POST retrieval/test` | admin, ai_engineer, data_manager | `models:read` / `rag:run` | non |
| `GET /api/v1/admin/settings/ai` | admin, ai_engineer | `settings:read` | non |
| `/legal-cases/*` | tout utilisateur connecté, **propriétaire uniquement** (filtre `userId` dans chaque requête) | — | non |
| `/api/v1/answers`, `answers/stream`, `explain`, `analyze`, `documents/analyze`, `voice/*` | tout utilisateur connecté | — | non |
| `GET /api/v1/corpora`, `POST /api/v1/search`, `GET /api/v1/articles/:id`, `GET /` | public (textes juridiques publics) | — | non |

Un utilisateur doit avoir **à la fois** un des rôles et toutes les permissions
indiquées. Les identifiants de route sont validés (`ParseUUIDPipe`). Le corps
des requêtes est filtré (`ValidationPipe` : `whitelist`, `forbidNonWhitelisted`).

## 5. MFA (AAL2)

Le frontend propose l'inscription d'un facteur TOTP (Supabase MFA) pour le
Control Center (`VITE_ADMIN_REQUIRE_MFA`). Le backend exige `aal = aal2` sur les
routes listées ci-dessus ; la valeur vient des claims dont la signature a été
vérifiée par `getClaims`, et concorde avec l'utilisateur renvoyé par `getUser`.

## 6. Base de données

La base est **privée au backend** : RLS actif sur les 15 tables des schémas
`public` et `demo`, aucune politique, aucun droit pour `anon` et `authenticated`
(vérifié en lecture seule le 8 décembre 2026), schéma `demo` inaccessible à ces
rôles. L'API REST de Supabase ne peut donc lire aucune donnée applicative. Le
cloisonnement entre utilisateurs est appliqué par le backend (requêtes filtrées
par propriétaire), puisque la connexion TypeORM n'a pas de contexte JWT par
requête. Migrations : `EnforceBackendOnlyDataAccess`, `RevokeResidualApiRoleGrants`.

## 7. Moteur IA

- Toutes les routes `/internal/v1/*` (14) exigent `Authorization: Bearer <jeton de service>`, comparé en temps constant (`hmac.compare_digest`) ; jeton d'au moins 32 caractères, refus au démarrage sinon.
- Documentation OpenAPI désactivée (`docs_url=None`, `openapi_url=None`) ; seule `/healthz` est publique.
- Le backend n'appelle le moteur que vers un hôte de sa liste blanche (`AI_ENGINE_ALLOWED_HOSTS`, ports autorisés) ; le jeton n'est jamais envoyé au navigateur.
- L'identité de l'utilisateur n'est pas transmise au moteur ; seul un `cache_scope` (SHA-256 opaque de l'identifiant, calculé par le backend) cloisonne le cache des réponses.
