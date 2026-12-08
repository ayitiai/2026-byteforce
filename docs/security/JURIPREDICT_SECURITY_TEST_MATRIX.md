# JuriPredict — Matrice des tests de sécurité

Date : 8 décembre 2026. « En ligne » : requêtes réelles vers Render (API) ou
RunPod (moteur), sans compte. « Automatisé » : tests du dépôt exécutés ce jour.
Aucun compte réel, aucune donnée de production modifiée.

Résultats des suites : backend 308 tests réussis (49 suites), frontend 315 tests
réussis (53 fichiers), moteur 238 tests réussis (4 ignorés, base dédiée absente ;
inchangé par cet audit).

| ID | Catégorie | Test | Attendu | Obtenu | Statut | Défaut |
|---|---|---|---|---|---|---|
| T-AUTH-01 | Authentification | `POST /api/v1/answers` sans jeton (en ligne) | 401 | 401 | PASS | — |
| T-AUTH-02 | Authentification | Jeton malformé (en ligne) | 401 | 401 | PASS | — |
| T-AUTH-03 | Authentification | JWT forgé `alg=none`, `aal2` (en ligne) | 401 | 401 | PASS | — |
| T-AUTH-04 | Authentification | `getClaims` en échec ou `sub` différent de `getUser` (automatisé, `auth.service.spec.ts`) | refus | refus | PASS | — |
| T-AUTH-05 | Authentification | Connexion sur un client Supabase isolé, jamais sur le client partagé (automatisé) | isolé | isolé | PASS | SEC-05 |
| T-AUTH-06 | Authentification | Mauvais identifiants → message générique (automatisé) | « Identifiants ou email invalides » | idem | PASS | — |
| T-AUTH-07 | Authentification | Connexion, mot de passe oublié, confirmation d'e-mail avec un compte de test | conformes à la politique | — | BLOCKED (pas de compte de test) | SEC-12 |
| T-AUTH-08 | Authentification | Redirection après connexion vers `//evil.example` ou `/\evil.example` (automatisé, `safeNext`) | refusée | refusée | PASS | — |
| T-SESS-01 | Session | `/users/me` avec jeton invalide (en ligne) | 401 | 401 | PASS | — |
| T-SESS-02 | Session | Changement de compte sur le même navigateur : données locales de l'ancien compte effacées (automatisé) | effacées | effacées | PASS | SEC-03 |
| T-SESS-03 | Session | Même compte reconnecté : données conservées (automatisé) | conservées | conservées | PASS | SEC-03 |
| T-SESS-04 | Session | Déconnexion : arrêt des requêtes et effacement local (code, `Sidebar.jsx`) | effacement | effacement | PASS (inspection) | — |
| T-SESS-05 | Session | Rotation / réutilisation du jeton de rafraîchissement, plusieurs onglets | selon réglages Supabase | — | BLOCKED (réglages et compte de test) | SEC-12 |
| T-AUTHZ-01 | Autorisation | `/api/v1/admin/users` sans jeton (en ligne) | 401 | 401 | PASS | — |
| T-AUTHZ-02 | Autorisation | `/users`, `/legal-cases` sans jeton (en ligne) | 401 | 401 | PASS | — |
| T-AUTHZ-03 | Autorisation | Rôles et permissions requis ensemble (automatisé, `permissions.guard.spec.ts`, specs admin) | 403 sinon | 403 | PASS | — |
| T-AUTHZ-04 | Autorisation | Dossier d'un autre utilisateur (code : filtre `userId` sur chaque requête ; e2e `legal-case.isolation`) | 404 | — | PASS (inspection) ; e2e non exécuté (base de test) | — |
| T-AUTHZ-05 | Autorisation | `PATCH /users/me` avec un champ `roles` | 400 (`forbidNonWhitelisted`) | — | PASS (inspection) | — |
| T-AUTHZ-06 | Autorisation | Utilisateur introuvable | 404 | 404 (code) | PASS | SEC-07 |
| T-MFA-01 | MFA | Route `@RequireAal2` avec `aal1` (automatisé, `mfa.guard.spec.ts`) | 403 | 403 | PASS | — |
| T-MFA-02 | MFA | AAL2 réel avec facteur TOTP, puis opération privilégiée | autorisé | — | BLOCKED (compte administrateur de test) | — |
| T-RLS-01 | RLS | RLS actif sur toutes les tables `public` et `demo` (en ligne, lecture seule) | oui | 15/15 | PASS | — |
| T-RLS-02 | RLS | Droits de `anon` / `authenticated` sur ces tables (en ligne) | aucun | aucun | PASS | — |
| T-RLS-03 | RLS | Droit d'usage du schéma `demo` pour `anon` / `authenticated` (en ligne) | non | non | PASS | — |
| T-API-01 | API | CORS depuis une origine inconnue (en ligne) | pas d'en-tête CORS | aucun | PASS | — |
| T-API-02 | API | CORS depuis l'origine Vercel (en ligne) | autorisée | autorisée | PASS | — |
| T-API-03 | API | `/api-docs` hors production sans `SWAGGER_ENABLED` (automatisé, `server-options.spec.ts`) | désactivé | désactivé | PASS ; en ligne : 200 tant que le correctif n'est pas déployé | SEC-04 |
| T-API-04 | API | `TRUST_PROXY` accepte seulement 1 à 5 sauts (automatisé) | oui | oui | PASS | SEC-01 |
| T-API-05 | API | Limite de débit par utilisateur derrière Render | compteur par client | — | NOT TESTED (après déploiement et `TRUST_PROXY=1`) | SEC-01 |
| T-ENG-01 | Moteur | `/internal/v1/answers` sans jeton (en ligne, 7 déc.) | 401 | 401 | PASS | — |
| T-ENG-02 | Moteur | Avec le jeton de service (en ligne, 7 déc.) | 200 | 200 | PASS | — |
| T-ENG-03 | Moteur | `/docs`, `/openapi.json`, `/redoc` (en ligne, 7 déc.) | 404 | 404 | PASS | — |
| T-ENG-04 | Moteur | Tests du 8 déc. | — | aucun pod déployé | BLOCKED | — |
| T-HDR-01 | En-têtes | CSP bloquante, `script-src 'self'`, `connect-src` limité (automatisé, `securityHeaders.test.js`) | oui | oui | PASS ; en ligne : encore `Report-Only` avant déploiement | SEC-02 |
| T-HDR-02 | En-têtes | HSTS, `nosniff`, `X-Frame-Options` (en ligne) | présents | présents | PASS | — |
| T-SEC-01 | Secrets | Fichiers `.env` ou motifs de clés suivis par Git | aucun | aucun | PASS | — |
| T-DEP-01 | Dépendances | `npm audit --omit=dev` backend / frontend | 0 | 0 / 0 (après SEC-08) | PASS | SEC-08 |
