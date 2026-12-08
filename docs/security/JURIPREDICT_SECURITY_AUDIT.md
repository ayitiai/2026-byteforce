# JuriPredict — Audit de sécurité (authentification, sessions, autorisations, plateforme)

Date : 8 décembre 2026. Périmètre : dépôt `2026-byteforce`, branche `fix/jury-p0`
(commit `fb141f7` et modifications locales de cet audit), services en ligne :
frontend Vercel (`2026-byteforce.vercel.app`), API Render
(`two026-byteforce.onrender.com`), base Supabase (lecture seule). Le moteur IA
n'était plus déployé au moment des tests en ligne (aucun pod RunPod) : ses
contrôles reposent sur le code et sur un test en ligne de la veille.

Méthode : lecture du code, requêtes en ligne non destructives (sans compte),
requête en lecture seule sur les droits PostgreSQL, audit des dépendances
(`npm audit --omit=dev`). Aucun compte réel n'a été utilisé ; aucune donnée ni
configuration de production n'a été modifiée.

Architecture détaillée : [JURIPREDICT_AUTH_SESSION_ARCHITECTURE.md](JURIPREDICT_AUTH_SESSION_ARCHITECTURE.md).
Tests : [JURIPREDICT_SECURITY_TEST_MATRIX.md](JURIPREDICT_SECURITY_TEST_MATRIX.md).
Corrections : [JURIPREDICT_SECURITY_REMEDIATION_REPORT.md](JURIPREDICT_SECURITY_REMEDIATION_REPORT.md).

## 1. Synthèse

**Aucun défaut P0 ni P1 n'a été trouvé.** Les contrôles essentiels sont en place
et vérifiés : validation des jetons côté serveur, rôles issus de `app_metadata`,
AAL2 sur les opérations d'administration sensibles, propriété des dossiers, base
privée au backend (RLS + droits retirés, vérifiés en ligne), moteur protégé par
jeton de service, aucun secret versionné.

Les défauts trouvés sont de niveau P2 et P3 : limite de débit partagée par tous
les utilisateurs derrière le proxy de Render, CSP non bloquante, données
juridiques locales d'un compte visibles par le compte suivant sur un appareil
partagé, documentation d'API exposée, code mort d'un second système de jetons,
une dépendance vulnérable. Tous sont corrigés dans le code ; plusieurs ne
prennent effet qu'après un déploiement et un réglage (voir §4).

## 2. Constats par domaine

### 2.1 Authentification
- Inscription et connexion par Supabase Auth (PKCE, e-mail/mot de passe, Google). Rôle impossible à choisir à l'inscription (rôles dans `app_metadata`). Redirections après connexion limitées aux chemins internes (`safeNext`). ✅
- Messages d'erreur génériques côté backend (« Identifiants ou email invalides »). ✅
- Réglages du projet Supabase (confirmation d'e-mail obligatoire, longueur minimale du mot de passe, protection contre les mots de passe divulgués, limites de débit d'Auth, durée des jetons) : **non vérifiables** sans accès au tableau de bord (BLOCKED).
- Route backend `POST /auth/login` (et `signUp` du service) : relais non utilisé par le frontend ; il utilisait le client Supabase partagé, qui gardait en mémoire la session du dernier utilisateur connecté → **SEC-05**.
- Second système de jetons HS256 (`JwtServices`, stratégie Passport `jwt`) présent mais jamais enregistré ni utilisé → **SEC-06**.

### 2.2 Sessions
- Validation du jeton : `getUser` (côté serveur Supabase, prend en compte la révocation) + `getClaims` (signature, expiration), `sub` concordants. Un JWT forgé `alg=none` est refusé (401, vérifié en ligne). ✅
- Déconnexion : `signOut()` global + effacement des données locales. ✅
- Expiration de session sans déconnexion explicite (jeton expiré, rafraîchissement refusé, autre personne sur le même navigateur) : les conversations et la bibliothèque, qui contiennent des questions juridiques, restaient lisibles par le compte suivant → **SEC-03**.
- Stockage : jetons dans le stockage du navigateur (`supabase-js`), lisibles par un script injecté ; la CSP n'était qu'en mode rapport → **SEC-02**. Passer à des cookies HttpOnly demanderait un serveur intermédiaire (non retenu, voir SEC-09).

### 2.3 Autorisations
- Toutes les routes non publiques portent `AuthGuard` ; les routes d'administration portent rôles **et** permissions ; les opérations sensibles exigent AAL2. Chaque route de l'administration a un `@Roles` (un garde sans métadonnées laisserait passer). ✅
- Objets : `legal-cases` filtre chaque lecture et écriture par propriétaire ; `PATCH /users/me` n'accepte que prénom et nom (pas de rôle, `forbidNonWhitelisted`). Aucun IDOR trouvé. ✅
- Rôles côté frontend lus dans `app_metadata` uniquement (`admin/core/permissions.js`). ✅
- Utilisateur inconnu (`GET /users/:id`) renvoyait 401 au lieu de 404 → **SEC-07**.

### 2.4 MFA / AAL2
- `MfaGuard` exige `aal2` issu de claims vérifiés ; appliqué à : liste, lecture et suppression d'utilisateurs, journaux d'audit, modification des réglages IA, lancement d'évaluations. ✅
- Tests de bout en bout avec un vrai facteur TOTP : non exécutés (comptes de test indisponibles) → BLOCKED.

### 2.5 Base de données Supabase
- Vérifié en ligne (lecture seule) : RLS actif sur les 15 tables (`public`, `demo`), 0 politique, aucun droit SELECT/INSERT/UPDATE/DELETE pour `anon` et `authenticated`, schéma `demo` sans droit d'usage pour eux. ✅
- Aucune clé `service_role` dans le code ni dans le dépôt (seulement mentionnée dans la documentation d'audit). ✅
- Requêtes SQL brutes paramétrées (`$1::uuid[]`, QueryBuilder) ; aucune concaténation de saisie utilisateur trouvée. ✅

### 2.6 Backend NestJS
- `helmet` (CSP, HSTS côté API), CORS limité à l'origine Vercel sans `credentials` (vérifié en ligne : aucune en-tête CORS pour une origine inconnue), `ValidationPipe` strict, limites de taille sur les documents et l'audio. ✅
- **Limite de débit** : `ThrottlerGuard` global (100/min) et limites par route (10/min sur `/answers/stream`, 10/min sur la connexion…) indexées par l'IP. Sans `trust proxy`, l'IP vue derrière Render est celle du proxy : **tous les utilisateurs partagent les mêmes compteurs** ; la protection contre la force brute devient aussi un risque de déni de service entre utilisateurs → **SEC-01**.
- Documentation OpenAPI publique sur Render (`/api-docs` → 200), servie hors production dès que `NODE_ENV` ≠ `production` (Render est en `staging`) → **SEC-04**.

### 2.7 Moteur IA (FastAPI)
- 14 routes internes, 14 appels à `authenticate` (comparaison en temps constant) ; jeton ≥ 32 caractères exigé au démarrage ; `/docs`, `/openapi.json`, `/redoc` désactivés. Test en ligne du 7 décembre : 401 sans jeton, 200 avec. ✅
- Le moteur ne reçoit ni identité ni jeton utilisateur ; le cache est cloisonné par un SHA-256 opaque calculé par le backend. ✅

### 2.8 Plateforme
- XSS : aucun `dangerouslySetInnerHTML` ni `innerHTML` ; le Markdown est rendu en éléments React, liens filtrés `http(s)` (`safeExternalUrl`). ✅
- En-têtes Vercel : HSTS (preload), `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` ; CSP en `Report-Only` → **SEC-02**.
- SSRF : le backend n'appelle que des hôtes fixes (moteur sur liste blanche, Lambbi, OpenAI, Anthropic, Supabase).
- Dépendances : backend, 1 critique (`cross-spawn` 7.0.6 via `argon2` → `cross-env`, injection de commande sous Windows uniquement) → **SEC-08** ; frontend : 0.

### 2.9 Secrets et configuration
- Aucun fichier `.env` versionné ; aucun motif de clé (Anthropic, OpenAI, JWT, AWS, clé privée) dans les fichiers suivis. ✅
- Secrets du moteur dans les secrets RunPod (`juripredict_ai_token`, `anthropic_api_key`) ; secrets du backend dans les variables Render. ✅
- Le jeton de service du moteur est conservé sur le poste du responsable (`~/.juripredict/ai-engine-service-token`) et a été lu pendant les sessions de travail assistées : rotation recommandée avant une mise en production (non effectuée).

## 3. Registre des défauts

| ID | Gravité | Composant | Fichier / route | Description | Impact | Cause | Statut |
|---|---|---|---|---|---|---|---|
| SEC-01 | P2 | Backend | `backend/src/main.ts`, `ThrottlerGuard` | Limites de débit indexées sur l'IP du proxy Render | Un utilisateur peut épuiser la limite de tous (10 réponses/min au total sur `/answers/stream`, 10 connexions/min) ; la limite par client ne protège plus contre la force brute | `trust proxy` non configuré | **FIXED** (code) ; effectif après `TRUST_PROXY=1` sur Render + déploiement |
| SEC-02 | P2 | Frontend | `frontend/vercel.json` | CSP en `Report-Only` | Un script injecté s'exécuterait et pourrait lire la session Supabase du stockage local | Politique laissée en mode rapport | **FIXED** (code) ; effectif au prochain déploiement Vercel |
| SEC-03 | P2 | Frontend | `frontend/src/App.jsx`, `lib/localData.js` | Données juridiques locales (conversations, bibliothèque) visibles par le compte suivant si la session se termine sans déconnexion explicite | Divulgation de questions juridiques sur un appareil partagé | Effacement uniquement sur le bouton « Se déconnecter » | **FIXED** |
| SEC-04 | P3 | Backend | `backend/src/main.ts` | `/api-docs` public sur Render (`NODE_ENV=staging`) | Cartographie complète des routes et des DTO pour un attaquant | Condition `NODE_ENV !== 'production'` | **FIXED** (code) ; effectif après déploiement |
| SEC-05 | P3 | Backend | `auth.service.ts` (`login`, `signUp`) | Connexion et inscription sur le client Supabase partagé | La session d'un utilisateur restait dans la mémoire du client partagé par toutes les requêtes | Client unique pour la vérification et la connexion | **FIXED** |
| SEC-06 | P3 | Backend | `auth/jwt.service.ts`, `auth/strategies/strategy.jwt.ts` | Second système de jetons HS256 inutilisé | Risque qu'un futur branchement accepte des jetons hors Supabase | Code mort | **FIXED** (supprimé) |
| SEC-07 | P3 | Backend | `users.service.ts` | Utilisateur introuvable → 401 | Réponse trompeuse (déconnexion côté interface) | Mauvaise exception | **FIXED** (404) |
| SEC-08 | P3 | Backend | `package-lock.json` | `cross-spawn` 7.0.6 (critique, Windows) | Injection de commande lors de l'exécution de scripts sous Windows | Version transitive ancienne | **FIXED** (7.1.2) |
| SEC-09 | P3 | Frontend | `services/auth.js` | Jetons dans le stockage du navigateur | Lisibles par un script injecté | Choix par défaut de `supabase-js` côté navigateur | **UNRESOLVED** (accepté, atténué par SEC-02) |
| SEC-10 | P3 | Backend | `POST /api/v1/search`, `GET /api/v1/articles/:id`, `GET /api/v1/corpora` | Routes publiques couvertes seulement par la limite globale | Charge sur la base par des requêtes anonymes | Textes publics par conception | **UNRESOLVED** (recommandation : limite par route) |
| SEC-11 | P3 | Backend | `POST /auth/login` | Relais de connexion inutilisé par le frontend | Surface d'attaque supplémentaire | Héritage | **UNRESOLVED** (conservé pour ne pas casser le contrat d'API ; suppression recommandée) |
| SEC-12 | — | Supabase | Réglages Auth du projet | Confirmation d'e-mail, politique de mot de passe, rotation des jetons de rafraîchissement, limites Auth | Inconnu | Pas d'accès au tableau de bord | **BLOCKED** |
| SEC-13 | P3 | Secrets | Jeton de service du moteur | Jeton lu pendant les sessions de travail | Exposition limitée au poste et aux journaux de session | Exploitation manuelle | **UNRESOLVED** (rotation recommandée, non effectuée) |
