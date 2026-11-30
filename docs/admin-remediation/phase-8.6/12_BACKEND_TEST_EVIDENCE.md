# Phase 8.6.4 — Preuves de tests backend

Date : 28 novembre 2026.

## Tests lancés

```powershell
cd backend
npm.cmd test -- --runInBand src/modules/admin/admin.service.spec.ts src/modules/admin/admin.security.spec.ts src/modules/admin/dto/admin-user-list-query.dto.spec.ts
npm.cmd run build
npm.cmd run test:e2e:isolated
```

- Tests ciblés : **3 suites, 23 tests réussis**. Couverture inclut projections d'agrégats, pagination audit/activity, codes de refus par rôle/permission/MFA, query DTO status valide/invalide, et refus de paramètres invalides.
- Build NestJS : **réussi**.
- PostgreSQL/E2E isolé : voir les résultats complets mis à jour dans `30_ADMIN_POSTGRES_E2E_RESULTS.md`. Résultat final : 6 suites, 28 tests passés sur PostgreSQL 18.7; le premier essai `pg_ctl start` ayant échoué (diagnostic et correctif dans `27_WINDOWS_POSTGRES_DIAGNOSTIC.md`).

Les tests unitaires ciblés utilisent Supertest avec AuthService et AdminService simulés; les tests unitaires des agrégations utilisent une DataSource simulée. Ils restent des preuves mockées distinctes. Les nouvelles preuves réelles sont les tests d'intégration dans `backend/test/admin.database.e2e-spec.ts`, qui utilisent l'AppModule, les requêtes HTTP Nest et PostgreSQL pour persister/lire les fixtures et contrôler permissions. Aucun token Supabase réel n'a été utilisé.

## Détail des nouveaux endpoints

| Endpoint | Autorisation | Preuve unitaire/contrôleur | Persistance runtime |
|---|---|---|---|
| `GET /api/v1/admin/metrics/overview` | Auth + rôle autorisé + `dashboard:read` | PostgreSQL fixture: 1 actif, 2 analyses, citationRate 50 %, 1 revue pending | PASSÉE sur DB isolée |
| `GET /api/v1/admin/metrics/analytics` | Auth + rôle autorisé + `dashboard:read` | PostgreSQL fixture: médiane 1 250 ms, langue fr, source | PASSÉE sur DB isolée |
| `GET /api/v1/admin/activity` | Auth + rôle autorisé + `dashboard:read` | pagination et événement persistant lu par HTTP | PASSÉE sur DB isolée |
| `GET /api/v1/admin/audit-logs` | Auth + admin + `security:read` + AAL2 | AAL1 et rôle standard refusés; admin AAL2 lit acteur/action; requête DB indépendante | PASSÉE sur DB isolée |
| `GET /api/v1/admin/users?status=...` | Auth + admin + `users:read` + AAL2 | `active` et `suspended` filtrés après UPDATE réel; `approved` refusé en 400 | PASSÉE sur DB isolée |

Les ressources `metrics`, `activity` et `audit-logs` sont IMPLEMENTED dans l'environnement de test isolé. Les déploiements staging/production restent non vérifiés.
