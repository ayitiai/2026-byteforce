# Phase 8.6.3 — Preuves des contrôles RLS

Date : 28 novembre 2026.

## Portée et statut

Les vérifications précédentes des phases 8.5–8.6.2 étaient statiques ou utilisaient des identités simulées. Elles ne prouvaient pas l'effet PostgreSQL de RLS. Cette phase ajoute une migration et un test PostgreSQL qui refuse de fonctionner hors d'une base locale `*_test` portant le marqueur `juripredict:isolated-test:v1`. Elle ne lit pas `.env` et ne contacte pas Supabase.

**Exécution mise à jour : réussie sur cluster temporaire isolé.** Le premier chemin `pg_ctl start` a échoué sur un jeton restreint Windows; le harnais démarre maintenant directement le binaire PostgreSQL avec les mêmes protections d'isolement. Les migrations, vérifications RLS et E2E ont terminé avec succès. Le cluster temporaire a été arrêté et supprimé après contrôle du marqueur.

## Assertions du test

`backend/scripts/test-rls-security.mjs` vérifie les 11 tables (`user`, `user-role`, `roles`, `legal_case`, `legal_case_revision`, `migrations`, `legal_source`, `legal_source_chunk`, `legal_analysis`, `legal_action_step`, `admin_audit_log`) :

- RLS activée sur chacune.
- Aucune policy présente sur ces tables et aucun privilège de table accordé à `PUBLIC`.
- Aucune permission de table SELECT/INSERT/UPDATE/DELETE pour `anon` et `authenticated`.
- Sous `SET ROLE anon` et `SET ROLE authenticated`, des requêtes SELECT, INSERT, UPDATE et DELETE sont refusées avec SQLSTATE `42501` sur la table sensible `user`. Les mutations utilisent des données factices et ne doivent modifier aucune ligne.
- Le rôle/owner effectif de la connexion de test et son attribut `BYPASSRLS` sont affichés pour établir les limites du test.

Ce modèle refuse tout accès client direct. Les tests « A lit son dossier », « A tente le dossier de B », « standard lit une ressource admin » et « admin autorisé/refusé » doivent être exercés dans NestJS avec le principal et les guards; ils ne peuvent pas être prouvés par des policies SQL puisque PostgreSQL ne reçoit pas de claims utilisateur. Les suites existantes testent certaines autorisations avec mocks, mais aucun appel à un fournisseur Supabase réel n'est simulé comme preuve de production. Toute autorisation des routes de lecture reste soumise aux guards NestJS; l'accès via le rôle privilégié backend contourne RLS.

## Résultats

Résultat de `npm.cmd run test:e2e:isolated` sur PostgreSQL 18.7 local éphémère :

| Vérification | Résultat | Environnement |
|---|---|---|
| Migrations TypeORM appliquées | 9/9 | Cluster temporaire loopback `*_test` |
| RLS sur les 11 tables | PASSÉ | 11/11 actives; aucune policy permissive; aucun grant PUBLIC/client |
| `anon`: privilèges absents et opérations rejetées | PASSÉ | `SET ROLE anon`, 4 opérations refusées |
| `authenticated`: privilèges absents et opérations rejetées | PASSÉ | `SET ROLE authenticated`, 4 opérations refusées |
| Routes dashboard/activity/audit/status avec vraie persistance | PASSÉ | NestJS E2E + fixtures PostgreSQL; détails dans le rapport 30 |
| Guards admin avec identité réelle Supabase/AAL2 | NON VÉRIFIÉ | Identités AuthService simulées; aucun fournisseur/token réel |
| Accès effectifs du rôle NestJS déployé | NON VÉRIFIÉ | Configuration déployée non consultée |
| Staging / production | NON VÉRIFIÉ | Aucune connexion distante |

Commandes d'exécution (si disponibles) :

```powershell
cd backend
npm.cmd run test:e2e:isolated
npm.cmd test -- --runInBand src/migrations/1794878000000-EnforceBackendOnlyDataAccess.spec.ts
```
