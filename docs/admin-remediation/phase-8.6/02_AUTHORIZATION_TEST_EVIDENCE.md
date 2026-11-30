# Phase 8.6.1 — Preuves de tests d’autorisation

## Cas couverts

- Absence de token et tokens rejetés par le service d’authentification → `401`.
- Jeton invalide/expiré et `sub` incohérent dans les tests du service Auth → rejet; le `AuthGuard` convertit le rejet en `401`.
- Utilisateur standard, rôle admin sans permission, et AAL1 sur les lectures de données personnelles → `403`.
- AAL1 avec rôle et permission adéquats sur les lectures admin à faible risque → autorisé.
- AAL2 avec rôle et permission adéquats sur la liste admin → autorisé.
- Une requête de changement de rôle ne correspond à aucune route admin existante (`404`); aucun endpoint de changement de rôle n’est implémenté.
- `MfaGuard` laisse passer les routes sans exigence AAL2, et rejette l’absence/AAL1/AAL invalide lorsqu’elle est requise.
- Les tests `AuthGuard` couvrent la confiance limitée aux claims d’application et le rejet des métadonnées utilisateur; `RolesGuard` et `PermissionsGuard` continuent de protéger les endpoints.

## Exécution

Commandes exécutées depuis `backend/` :

```powershell
npm.cmd test -- --runInBand
npm.cmd run build
npm.cmd run lint
```

Résultats : **31 suites réussies, 154 tests réussis**, build Nest réussi. Le lint termine avec succès et rapporte 12 avertissements préexistants dans des fichiers hors du périmètre de cette modification. Les tests unitaires utilisent un `AuthService` simulé pour les tests HTTP d’admin et des clients Supabase simulés pour les tests Auth. Ils ne valident pas la configuration ni les clés d’un projet Supabase réel.

À la date de cette phase 8.6.1, les E2E avec base réelle n’avaient pas été lancés. La phase 8.6.2 a depuis exécuté les E2E sur PostgreSQL isolé; voir [04_BACKEND_E2E_SETUP_REPORT.md](./04_BACKEND_E2E_SETUP_REPORT.md) et [05_MIGRATION_TEST_EVIDENCE.md](./05_MIGRATION_TEST_EVIDENCE.md).
