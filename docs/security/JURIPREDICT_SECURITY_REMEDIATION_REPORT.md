# JuriPredict — Rapport de remédiation de sécurité

Date : 8 décembre 2026. Branche : `fix/jury-p0`. **Rien n'est commité ni
déployé** : les corrections sont dans l'arbre de travail et attendent
l'autorisation de commit, de push et de déploiement.

## 1. Corrections

| ID | Correction | Fichiers | Tests |
|---|---|---|---|
| SEC-01 | Confiance au proxy configurable : `TRUST_PROXY` (nombre de sauts, 1 à 5 ; toute autre valeur ignorée pour empêcher l'usurpation d'IP par `X-Forwarded-For`). Les limites de débit redeviennent propres à chaque client. | `backend/src/main.ts`, `backend/src/common/http/server-options.ts` | `server-options.spec.ts` |
| SEC-02 | CSP passée de `Content-Security-Policy-Report-Only` à `Content-Security-Policy` (même politique : scripts du site uniquement, connexions vers le site, l'API Render et Supabase). Vérifié qu'aucun script en ligne ni ressource tierce non autorisée n'est utilisé. | `frontend/vercel.json` | `frontend/src/lib/securityHeaders.test.js` |
| SEC-03 | Les données locales (conversations, bibliothèque) sont associées au compte (`juripredict.owner.v1`). Quand un autre compte se connecte, elles sont effacées avant affichage ; même compte : conservées ; « tout effacer » efface aussi le propriétaire. | `frontend/src/lib/localData.js`, `frontend/src/App.jsx` | `localData.test.js` (4 tests) |
| SEC-04 | `/api-docs` : jamais en production, actif par défaut en développement et en test seulement, ailleurs uniquement avec `SWAGGER_ENABLED=true`. | `backend/src/main.ts`, `server-options.ts` | `server-options.spec.ts` |
| SEC-05 | Connexion et inscription sur un client Supabase isolé (`SupabaseService.createIsolatedClient()`), jamais sur le client partagé qui vérifie les jetons. | `backend/src/supabase/supabase.service.ts`, `backend/src/modules/auth/auth.service.ts` | `auth.service.spec.ts` (2 tests) |
| SEC-06 | Suppression du second système de jetons HS256 inutilisé (`JwtServices`, stratégie Passport `jwt`, interface associée). Le typage de `request.user` dans `AuthGuard` est rendu explicite (il venait de Passport). | `backend/src/modules/auth/jwt.service.ts`, `strategies/strategy.jwt.ts`, `interfaces/jwt.interface.ts` (supprimés), `backend/src/common/guard/auth.guard.ts` | suite backend |
| SEC-07 | Utilisateur introuvable : 404 au lieu de 401. | `backend/src/modules/users/users.service.ts` | suite backend |
| SEC-08 | `cross-spawn` 7.0.6 → 7.1.2 (verrouillage seulement, même version majeure). | `backend/package-lock.json` | `npm audit --omit=dev` : 0 |

## 2. Vérifications exécutées

| Commande | Résultat |
|---|---|
| `backend: npm test` | 308 tests réussis, 49 suites |
| `backend: npm run build` | réussi |
| `backend: oxlint` (fichiers modifiés) | aucune nouvelle alerte (alertes existantes : fichier `signup.dto.ts` vide, import inutilisé dans `login.dto.ts`, spread dans `users.service.ts`) |
| `frontend: npm run lint`, `npm test`, `npm run build` | réussis ; 315 tests |
| `npm audit --omit=dev` (backend, frontend) | 0 vulnérabilité |
| Requêtes en ligne non destructives et lecture seule PostgreSQL | voir la matrice de tests |

Non exécutés : tests de bout en bout Playwright (pas de serveur de test dans
cette session), tests e2e backend sur base de test (`test/*.e2e-spec.ts`),
tests avec de vrais comptes (connexion, MFA, rafraîchissement), tests du moteur
en ligne (aucun pod déployé).

## 3. Avant / après

| Point | Avant | Après (code) |
|---|---|---|
| Limite de débit derrière Render | partagée par tous | par client, après `TRUST_PROXY=1` |
| CSP | rapport seulement | bloquante |
| Appareil partagé | conversations de l'ancien compte visibles | effacées au changement de compte |
| `/api-docs` sur Render | public | fermé sauf `SWAGGER_ENABLED=true` |
| Client Supabase partagé | gardait la dernière session connectée | ne sert qu'à vérifier les jetons |
| Second système de jetons | présent, inutilisé | supprimé |
| Dépendances vulnérables (prod) | 1 critique (backend) | 0 |

## 4. Actions de déploiement nécessaires (non effectuées, autorisation requise)

1. Commit et push des corrections, puis déploiement Render et Vercel.
2. Sur Render : ajouter `TRUST_PROXY=1`. Ne pas définir `SWAGGER_ENABLED` (ou `false`) pour fermer `/api-docs`.
3. Après déploiement : vérifier `Content-Security-Policy` (bloquante) sur le site, parcourir connexion, Google, assistant, voix et Control Center pour s'assurer qu'aucune ressource légitime n'est bloquée ; `/api-docs` → 404 ; en-têtes `x-ratelimit-remaining` propres à chaque client.

## 5. Risques restants

- **SEC-09** Jetons dans le stockage du navigateur (atténué par la CSP bloquante).
- **SEC-10** Routes publiques (`search`, `articles`, `corpora`) sous la seule limite globale ; recommandation : `@Throttle` dédié.
- **SEC-11** `POST /auth/login` inutilisé ; suppression recommandée après accord de l'équipe (changement du contrat d'API).
- **SEC-12** Réglages Supabase Auth à vérifier dans le tableau de bord : confirmation d'e-mail, longueur minimale du mot de passe et protection contre les mots de passe divulgués, rotation et intervalle de réutilisation des jetons de rafraîchissement, limites de débit d'Auth, URL de redirection autorisées (seulement le domaine Vercel et le local).
- **SEC-13** Rotation du jeton de service du moteur (et de la clé Anthropic si elle a circulé) avant une mise en production.
- Le moteur n'est plus déployé : à recréer, puis à retester (T-ENG-01 à 03).

## 6. Évaluation

Aucun contournement d'authentification ni d'autorisation n'a été trouvé, et les
contrôles critiques sont vérifiés en ligne. Cette évaluation ne vaut pas
certification « prête pour la production » : plusieurs tests nécessitent des
comptes de test, l'accès aux réglages Supabase et un déploiement des correctifs.
