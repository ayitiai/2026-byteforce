# Phase 8.6.2 — Rapport de configuration E2E Backend

## Exécution PostgreSQL réelle

Commande exécutée depuis `backend/` :

```powershell
npm.cmd run test:e2e:isolated
```

Le lanceur a initialisé un nouveau cluster PostgreSQL local, créé une base dédiée temporaire, validé l’identité du serveur, appliqué les migrations, vérifié le schéma, puis lancé Jest en série. **Résultat final : 6 suites réussies, 25 tests réussis.** Le cluster a ensuite été arrêté et son dossier temporaire propre au lanceur supprimé.

Les suites couvrent l’initialisation complète d’AppModule et de TypeORM, le parcours et l’isolation des dossiers juridiques, l’intake, la recherche et la lecture des sources juridiques, les refus d’accès AI Engine, la limitation de débit et les lectures admin.

## Preuve admin et persistance

`admin.database.e2e-spec.ts` écrit un utilisateur et une source marqués comme fixtures, appelle les routes admin, puis confirme les données via les dépôts PostgreSQL. Après la liste admin, une **seconde connexion `pg.Client`** relit l’utilisateur et l’événement `admin_audit_log` : cela vérifie la persistance réelle au-delà de la connexion HTTP/TypeORM initiale. Le test couvre aussi la lecture de détail, AAL2 pour les profils, AAL1 pour les lectures autorisées de corpus et sources, les refus pour utilisateur standard/permission manquante, et l’absence de route de changement de rôle. Les fixtures admin et les journaux de test sont supprimés par identifiants ciblés dans `afterAll`.

Les tests existants créent, lisent et modifient également des dossiers, analyses et étapes en base, vérifient l’isolation entre propriétaires, les contraintes/idempotence et nettoient les fixtures par identifiants générés. Les tests ferment leurs applications NestJS et connexions après usage.

## Limites d’authentification et périmètre API

Ces E2E **ne contactent pas Supabase Auth réel**. Le test admin remplace `AuthService.validateToken` par des identités déterministes afin de tester les gardes HTTP, les rôles, les permissions et le MFA. Les tests de dossiers utilisent un `TestUserGuard` via un en-tête de test. Le test de l’API publique remplace également `AuthGuard` pour isoler les comportements base/AI Engine. Ces mocks sont visibles et explicitement nommés comme tests simulés; les tests `AuthService`/`AuthGuard` unitaires demeurent distincts de cette preuve PostgreSQL.

Le contrôleur admin offre actuellement les lectures `users`, `users/:id`, `corpora` et `legal-sources`. Il n’expose pas de dashboard, de gestion admin des documents, ni de création/modification/suppression des utilisateurs ou des rôles. Aucun test ni endpoint de mutation admin n’a été inventé. Les parcours de création, modification, archivage et restauration exercés sont ceux des dossiers juridiques existants.

Le mode E2E réel attend `TEST_DATABASE_URL` et contrôle l’adresse, le nom, le marqueur de base et le schéma avant d’exécuter les suites. Il ne charge pas `.env` pour sélectionner la cible PostgreSQL et n’emploie pas de projet Supabase externe.
