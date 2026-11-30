# Phase 8.6.2B — Résultats E2E admin et PostgreSQL

## Exécutions

Commande reproductible :

```powershell
cd backend
npm.cmd run test:e2e:isolated
```

Résultat final sur PostgreSQL 18.7 éphémère : **6 suites réussies, 28 tests réussis**, incluant les E2E HTTP NestJS avec requêtes et fixtures PostgreSQL réelles. Les tests utilisent un AuthService remplacé par des identités de test; ils valident les guards, mais ne se connectent pas à un fournisseur Supabase réel. Le passage séparé des tests unitaires ciblés précédents (3 suites, 23 tests) est une preuve mockée distincte, non comptée dans les 28 E2E.

Le dernier passage a désigné un fichier temporaire vide avec `DOTENV_CONFIG_PATH`; TypeORM a confirmé `injected env (0)`. Le harnais a arrêté le processus PostgreSQL et supprimé son propre cluster après succès.

## Routes et données réelles contrôlées

- **Dashboard** — insérés en PostgreSQL un utilisateur actif, deux dossiers d'analyse, une analyse citant une source et une source en attente. `GET /metrics/overview` renvoie 1 utilisateur actif, 2 questions/analyse, `citationRate` 50 %, 1 revue en attente et une série quotidienne dont le total est 2. `GET /metrics/analytics` renvoie une latence médiane réelle de 1 250 ms, `fr: 2` et la source fixture citée une fois.
- **Activité** — `GET /activity?page=1&pageSize=10` lit les événements persistés et retourne l'acteur UUID vérifié ainsi que `users.list`. Le `GET activity.list` est lui-même persisté.
- **Journaux d'audit** — admin AAL2 avec `security:read` peut lire les lignes persistées avec acteur, action et type de ressource. AAL1 et utilisateur standard reçoivent 403. Les événements de consultation sont vérifiés par une requête PostgreSQL indépendante.
- **Utilisateurs/status** — les statuts `active` puis `suspended` sont lus et filtrés depuis PostgreSQL après mise à jour contrôlée de la fixture. `status=approved` reçoit 400.
- **RLS client** — 11 tables protégées; `anon` et `authenticated` n'ont aucun privilège de table et leurs SELECT/INSERT/UPDATE/DELETE sont refusés. Le backend de test se connecte en propriétaire `postgres` superutilisateur/BYPASSRLS; ce résultat ne représente pas un rôle déployé non privilégié.

Les fixtures sont des lignes marquées `[TEST FIXTURE]`, sur un cluster aléatoire créé pour cette campagne. Le test les supprime; après réussite, le lanceur arrête et retire le cluster temporaire complet après contrôle de son marqueur. Le service PostgreSQL Windows sur 5432 reste intact.

## Ce que ces tests n'établissent pas

- Authentification avec un vrai projet Supabase, signature/révocation de vrai JWT, synchronisation `app_metadata` et MFA fournisseur.
- Droits effectifs du compte TypeORM de staging/production, application des migrations dans ces environnements ou isolation RLS face à leur rôle runtime.
- Fonctionnement des 20 ressources admin restantes, qui demeurent bloquées faute de persistance ou fournisseur backend.

Les ressources `metrics`, `activity` et `audit-logs` sont désormais **IMPLEMENTED dans le code et validées avec PostgreSQL isolé**. Staging/production ne sont pas déclarés validés.
