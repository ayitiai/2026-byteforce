# Synthèse — administration, backend et migrations

Date : 28 novembre 2026. Revue statique du workspace; tests locaux ciblés. Aucun accès DB/Supabase externe ni migration lancée.

## Verdict global : C — PARTIELLEMENT INTÉGRÉ

Le Control Center React est riche et son client API est générique et authentifié, mais il cible `/api/v1/admin/*`. Aucun contrôleur NestJS `/admin` n'a été identifié. Les 28 collections API consommées par l'admin ne correspondent donc pas à des routes NestJS confirmées. Un sous-ensemble de données existe côté Backend sous d'autres routes (notamment `/users`, `/api/v1/corpora`) sans raccord contractuel avec leurs appels admin. En mode démo les lectures sont simulées; les écritures sont explicitement refusées.

## États distincts

- Connexion Frontend/Backend admin : **0/37 routes administratives ayant une chaîne API/endpoint admin correspondante confirmée (0%)**. Méthode : compter les 37 entrées de `ADMIN_ROUTES` et vérifier pour chaque collection le chemin généré par `BASE` contre les décorateurs de tous les controllers Nest. Le 0% mesure une route admin confirmée, pas l'existence de code partagé ni une réponse observée sur serveur.
- Couverture UI : 37 routes configurées sur 7 sections; pages réelles présentes, plusieurs écrans CRUD/actions.
- Migrations : **7 fichiers TypeORM présents**, tous avec `up()` et `down()`; aucun fichier Supabase SQL/migration séparé recensé.
- Entités TypeORM : **9**, correspondant statiquement aux **9 tables applicatives** créées par les migrations. Cette correspondance n'est pas un diff contre un schéma DB réel.
- Couverture des données admin : **9/9 tables des entités TypeORM actuelles ont une migration; 0 manquante dans ce périmètre.** Au moins 17 domaines de ressources admin (abonnements, modèles/jobs, datasets/RAG, reviews, conversations/feedback, sessions/audit, settings...) n'ont pas de table/entité locale correspondante. Ce nombre compte des domaines UI sans modèle local, pas des tables obligatoires : certaines métriques, intégrations ou sessions peuvent être dérivées ou gérées par un fournisseur externe.
- Migrations appliquées vérifiées : **0**. **État d'application des migrations : NON VÉRIFIÉ — accès à la base indisponible ou non autorisé.**
- RLS : activée sur tables identifiées par migrations, politiques `CREATE POLICY` absentes dans les migrations recensées; runtime non vérifié. Rôle Backend documenté comme `postgres`/BYPASSRLS, configuration réelle inconnue.

## Cinq problèmes prioritaires

1. 28 collections du client admin ciblent un espace `/api/v1/admin` sans contrôleur admin observé.
2. Le CRUD admin d'utilisateurs est incompatible : Frontend `/api/v1/admin/users` (list/create/patch/delete/actions), Backend `/users` n'offre que me/list/read/delete; pas de create/update admin identifié.
3. Pages de rôles/permissions reposent sur des constantes frontend; Backend utilise claims `app_metadata`, et tables `roles`/`user-role` ne constituent pas la source observée du guard.
4. UI annonce contrôle de sessions, audit logs, paramètres, activité, ingestion et métriques; aucun endpoint/modèle/table dédié correspondant détecté pour plusieurs de ces domaines.
5. Pas de policies RLS; application des migrations et privilèges réellement utilisés impossibles à confirmer.

## Limites

Build de la conversation précédente non répété ici; tests admin frontend 34/34 et tests users backend 5/5 passent. Tests unitaires/mocks seulement. Pas d'E2E, de DB, de test Supabase, de test JWT/MFA externe, ni d'historique Git accessible. Aucun secret consulté.
