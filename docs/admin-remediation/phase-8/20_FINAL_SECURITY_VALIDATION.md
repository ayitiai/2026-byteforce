# Phase 8.5 — Validation sécurité finale

Date : 28 novembre 2026. Vérifications statiques du code local; aucune requête à Supabase, PostgreSQL ou à un environnement déployé.

## Authentification, RBAC et MFA

- `AuthGuard` exige un Bearer; `AuthService` appelle Supabase `getUser` et `getClaims`, vérifie les erreurs et la concordance du `sub`. Le code traduit les tokens absents, invalides ou expirés en 401.
- `AdminController` applique au niveau classe `AuthGuard`, `RolesGuard`, `PermissionsGuard` et `MfaGuard`. Les quatre handlers admin définissent explicitement rôle, permission et exigence AAL2 via le guard global.
- Cela diverge de la matrice phase 8.4 qui déclare AAL2 non requis pour plusieurs lectures. Le code actuel exige AAL2 sur tous les GET admin; il faut valider la politique et aligner matrice, guards et tests.
- Les rôles/permissions viennent des claims vérifiés `app_metadata`. Les tables locales `roles` et `user-role` ne sont pas la source utilisée par les guards.
- React `AdminGuard`/permissions améliorent la navigation, mais ne sont pas la sécurité serveur. Le code du backend refait ses propres contrôles.
- **Non testés avec le vrai fournisseur :** sans token, token invalide/expiré, utilisateur standard, admin, permission manquante, MFA non vérifiée et AAL2. Aucun compte ni token de test Supabase n’a été utilisé.

## Routes et données

Les quatre routes présentes sont sous `@UseGuards(...)` et n’exposent que des projections de lecture. La validation globale Nest utilise `whitelist`, `forbidNonWhitelisted` et `transform`. `AdminListQueryDto` borne page/pageSize, recherche, tri/order et filtres; les champs de tri sont allowlistés. Throttler global : 100 requêtes par fenêtre de 60 secondes. Ces contrôles sont confirmés dans le code, pas dans un serveur actif.

Les entrées admin de `AdminService` journalisent l’acteur vérifié, l’action, le type et l’identifiant de ressource; le logger consulté ne journalise ni Bearer, ni payload, ni récit juridique. Le schéma de `admin_audit_log` ne contient pas de payload. Une inspection de code ne prouve pas le comportement de tous les collecteurs/logs d’hébergement.

## RLS, base et droits effectifs

- RLS est activée par migrations sur les tables listées dans le rapport de migration; les migrations ne créent **aucune policy**.
- Révocation `anon`/`authenticated` ne démontre ni les privilèges effectifs du rôle TypeORM, ni l’isolation utilisateur, ni l’absence de bypass.
- Les lectures admin insèrent dans `admin_audit_log`; la migration correspondante est présente, mais pas vérifiée comme appliquée. Le succès de la route dépend donc du schéma et des grants/runtime RLS.
- Tests autorisation RLS PostgreSQL : **0**; tests multi-utilisateurs/IDOR admin : **0**.

## Secrets, transport et exposition réseau

Une recherche statique de noms/empreintes de secrets (`SUPABASE_SERVICE_ROLE_KEY`, `AI_ENGINE_SERVICE_TOKEN`, `OPENAI_API_KEY`, préfixes `sk-` et `sb_secret_`) n’a trouvé aucune occurrence dans `frontend/src`, `frontend/public` ni `.env.example`. Les fichiers locaux `.env` n’ont pas été lus; le `.gitignore` frontend exclut `.env`. Cette recherche n’est pas une analyse historique Git ni une certification exhaustive.

La configuration frontend exige HTTPS pour un build production et interdit les hôtes/IP locaux comme API de production. Aucune URL ou valeur d’environnement n’est publiée ici. `main.ts` applique Helmet et CORS à une allowlist configurée; Swagger est monté uniquement hors production. Le client vers AI Engine est configuré avec hôtes/ports autorisés, timeout et token de service côté backend. Le réseau réel, le TLS effectif, le DNS privé et l’exposition du service AI Engine n’ont pas été sondés.

## Écarts et limites

Le code fournit des protections cohérentes côté Nest, mais aucune n’est certifiée contre un service réel. Le risque principal reste la configuration PostgreSQL privilégiée avec RLS sans policies, à laquelle s’ajoute l’écriture d’audit obligatoire et dépendante de la migration. Aucune analyse SCA/CVE ou scan d’historique Git n’a été lancée.

