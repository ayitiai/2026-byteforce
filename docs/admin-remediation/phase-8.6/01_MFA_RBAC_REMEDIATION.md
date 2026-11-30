# Phase 8.6.1 — MFA, RBAC et autorisation administrative

## Décision de politique

`MfaGuard` reste un contrôle supplémentaire. Il n’authentifie pas l’utilisateur et ne remplace ni `AuthGuard`, ni `RolesGuard`, ni `PermissionsGuard`. Il exige AAL2 seulement lorsqu’une route porte `@RequireAal2()`. L’absence de ce décorateur retire uniquement l’exigence MFA; les autres gardes restent en place.

| Route | Autorisation conservée | MFA |
|---|---|---|
| `GET /api/v1/admin/users` | rôle `admin`, permission `users:read` | AAL2, car la liste expose des données personnelles |
| `GET /api/v1/admin/users/:id` | rôle `admin`, permission `users:read` | AAL2, car le détail expose des données personnelles |
| `GET /api/v1/admin/corpora` | rôle autorisé par la route, permission `datasets:read` | non; lecture à faible risque |
| `GET /api/v1/admin/legal-sources` | rôle autorisé par la route, permission `legal:read` | non; lecture à faible risque |
| `GET /users`, `GET /users/:id`, `DELETE /users/:id` | AuthGuard, rôle `admin`, permissions respectives `users:list`, `users:read`, `users:delete` | AAL2 conservé |

Les routes admin ne font confiance qu’au principal construit par `AuthGuard` après `AuthService.validateToken`. Ce service vérifie le token avec Supabase, obtient les claims vérifiés, exige un `sub` correspondant à l’identifiant retourné par `getUser`, et rejette les tokens invalides ou expirés. Le niveau AAL provient de ces claims vérifiés. Les rôles et permissions proviennent de `app_metadata`; `user_metadata` n’est pas utilisé pour l’autorisation.

## Portée et limites

Le contrôleur admin actuel ne contient pas de route pour modifier les rôles, paramètres de sécurité, sessions, intégrations, modèles ou décisions juridiques. Aucun chemin de privilège n’a été ajouté. Toute future mutation privilégiée (notamment rôle, utilisateur, sécurité, corpus, déploiement, révocation de session ou décision) doit conserver auth + RBAC + permission et porter `@RequireAal2()`.

Aucune migration, modification Supabase externe, ni changement de secret n’a été effectué. L’audit est limité au code et aux tests automatisés avec identités simulées; il ne constitue pas une validation de configuration d’un projet Supabase réel.
