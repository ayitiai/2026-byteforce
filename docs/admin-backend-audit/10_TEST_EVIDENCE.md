# Preuves et tests

Date audit: 28 novembre 2026. Tests ciblés locaux, aucun serveur/db externe.

- Frontend `npm.cmd test -- --run src/admin`: **6 fichiers, 34 tests passent** (navigation, guard, permissions, ressources admin, hooks/schemas selon filtre).
- Backend `npm.cmd test -- --runInBand src/modules/users`: **3 suites, 5 tests passent**.
- Tests n'exercent pas un Nest HTTP + Supabase + PostgreSQL réel; services/resources sont mockés.
- Inventaire statique: 37 routes config dans `frontend/src/admin/navigation.js`; 28 `createResource` dans api files; aucun `@Controller('admin')` trouvé. Controllers présents : auth, legal-case, public-api, users, root.
- Migrations: 7 fichiers `backend/src/migrations`; 9 `@Entity`; 9 tables métier visées dans migrations; glob de migration et `synchronize:false` en data-source.
- RLS recherche statique: ENABLE/REVOKE/GRANT/DISABLE dans migrations, aucune `CREATE POLICY` détectée.
- Aucun migration show/SQL exécuté; aucun secret lu; aucune requête réseau; pas de test mutation de données.

Limites : pas de vérification de claims avec Supabase staging, comportement AAL2 réel, JSON d'API réel, historique TypeORM de DB, privilèges et policies effectifs, RLS, pagination runtime, workflow admin ou utilisateur non-admin HTTP.
