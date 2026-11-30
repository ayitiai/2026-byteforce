# Phase 8.2 — Sécurité Backend admin

## Contrôles appliqués aux 4 routes

- `AuthGuard` appelle l'`AuthService` existant; celui-ci vérifie Supabase `getUser` + `getClaims`, signature/expiry, et concordance `sub`/user ID. Le principal est dérivé du résultat vérifié, jamais du body/query.
- `RolesGuard` vérifie les rôles extraits de `app_metadata`.
- `PermissionsGuard` impose une permission extraite de `app_metadata.permissions`.
- `MfaGuard` exige `aal2` pour chaque appel admin protégé.
- UUID utilisateur validé par `ParseUUIDPipe`; DTO de liste passe par ValidationPipe global (whitelist, forbid unknown, transform). PageSize 1..100; tri issu d'une allowlist; recherche bornée et paramétrée.
- La liste/détail sélectionne uniquement id, prénom, nom, courriel, rôle, date de création; la colonne `password` de l'entité n'est pas sélectionnée ni sérialisée.
- Les logs de lecture consignent acteur/opération/date et ID cible pour lecture détail; aucune recherche ou donnée juridique n'est journalisée.

## Tests de contrôle

`admin.security.spec.ts` vérifie HTTP 401 sans token/invalide, 403 utilisateur standard, administrateur sans permission, admin AAL1, accès admin AAL2, query pagination invalide et UUID mal formé. Ces tests substituent `AuthService` et `AdminService` par des mocks : ils démontrent le comportement des guards dans le module de test, pas une signature JWT Supabase réelle ni les claims d'un projet connecté.

`admin.service.spec.ts` vérifie projection sans password, recherche/pagination/tri, 404 user absent, 501 filtre status non représenté, adaptation corpus/status, et propagation d'erreur DB. Pas de PostgreSQL réel.

## Risques et limites restantes

1. Les rôles/permissions de production dans Supabase `app_metadata` doivent être provisionnés. L'interface frontend calcule aussi ses permissions localement; elle ne remplace pas ces claims serveur. Sans claims exacts, API renvoie 403.
2. `users:list` utilisé par ancien endpoint `/users` est différent de `users:read` utilisé par le nouveau endpoint admin; la politique admin UI cible `users:read`. Aucune migration d'autorisation ou metadata réelle n'a été modifiée.
3. Le DTO admin renvoie le rôle enregistré dans la colonne `user.UserRole`; l'autorisation, elle, est basée sur les rôles signés `app_metadata`. La cohérence/provisionnement entre cette colonne et les claims n'est pas vérifiée et la valeur affichée peut diverger de la permission effective.
4. Les accès user-list/détail sont loggés dans Logger; aucun stockage append-only, corrélation request ID, rétention ou accès au collecteur n'est configuré/vérifié ici. Ne pas présenter ce log comme audit réglementaire durable.
5. Aucun write admin implémenté; par conséquent aucune mutation privilège, élévation de rôle, suppression, upload, décision juridique ou action session n'est exposée.
6. Aucune route ne contourne Nest pour joindre PostgreSQL/Supabase Admin API ou FastAPI.
7. RLS reste telle qu'elle est dans les migrations; aucune policy ni privilège DB n'a été modifié. Le rôle de connexion en environnement réel demeure non vérifié.

## État des tests

Build `npm.cmd run build` réussi. Suite complète `npm.cmd test -- --runInBand`: 30 suites, 148 tests réussis. Tests locaux/mocks; aucune intégration externe, DB, Supabase staging ou E2E réel.
