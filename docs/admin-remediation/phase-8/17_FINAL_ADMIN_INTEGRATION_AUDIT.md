# Phase 8.5 — Audit final d’intégration administrative

Date : 28 novembre 2026  
Périmètre : code local de `frontend/` et `backend/`, rapports d’audit antérieurs et livrables phases 8.1 à 8.4. Aucun fichier `.env` n’a été lu et aucune base distante n’a été contactée.

## Verdict : C — PARTIELLEMENT INTÉGRÉ

Le code Nest expose désormais quatre routes admin sous `/api/v1/admin`, et les vues React des utilisateurs, corpus et sources juridiques appellent ces mêmes chemins. Le tableau de bord n’a pas d’API métriques; la majorité des collections restent sans route Nest. Aucun appel n’a été validé de bout en bout contre Supabase ou PostgreSQL. Le verdict décrit donc une intégration partielle dans le code, pas un service validé en fonctionnement.

Les preuves actuelles ne permettent pas le verdict A : les E2E backend sont bloqués faute d’un `TEST_DATABASE_URL` local dédié; les tests de refus 401/403, AAL2, persistance et RLS n’ont pas été faits avec les vrais services; les huit migrations n’ont pas d’état d’application vérifié. Les tests frontend couvrent des réponses simulées et ne remplacent pas ces contrôles.

## Indicateurs et méthode

| Indicateur | Résultat vérifié | Méthode / limite |
|---|---:|---|
| Routes React admin | 37 | `ADMIN_ROUTES`, dont 34 entrées visibles et 3 routes détail cachées. Ce ne sont pas des endpoints HTTP. |
| Ressources API administratives | 28 | Ressources `createResource` des sept modules frontend. |
| État des 28 familles de ressources | 3 raccordées mais non testées en runtime; 23 bloquées; 1 partielle; 1 dépendance externe | Matrice 18; 25 familles n’ont pas de route Nest utilisable complète. Les trois écritures utilisateur attendues (création/invitation, mise à jour, suppression/actions) sont aussi absentes du contrat admin. |
| Formes méthode/chemin nécessaires | 49 | Décompte de l’inventaire phase 8.1 : 27 GET collection, 4 GET détail, 2 GET métriques, 8 POST création/upload, 1 PATCH settings, 7 POST actions. Ce sont des formes d’appels UI, pas 49 handlers serveur uniques. |
| Formes exclues comme dépendance externe | 2 | Sessions (GET liste, POST révocation) : fournisseur Supabase; aucun endpoint ou workflow fournisseur défini. |
| Endpoints API nécessaires au taux | 47 | 49 formes moins les deux opérations sessions externes. Aucune autre famille n’est exclue comme non nécessaire. |
| Endpoints Nest admin présents | 4 | `GET users`, `GET users/:id`, `GET corpora`, `GET legal-sources`, confirmés par décorateurs dans `AdminController`. |
| Endpoints raccordés au chemin correspondant | 4 / 47 = **8,51 %** | Comparaison statique des appels frontend aux quatre routes réellement déclarées. Cela ne signifie pas qu’ils répondent en runtime. |
| Endpoints testés contre le vrai service | 0 / 4 | Aucun E2E admin frontend → Nest → PostgreSQL n’a pu tourner. Les tests avec `fetch`/Playwright interceptés sont simulés. |
| Chemins de lecture vérifiés avec réponses frontend simulées | 4 | Vitest couvre users liste/détail, corpus et sources; ceci ne teste pas Nest ni PostgreSQL. |
| Fonctionnalités admin validées de bout en bout | 0 / 37 = **0 %** | Aucun parcours n’a été réussi contre les services réels. |
| Pages reliées mais runtime non testé | 4 | Utilisateurs, détail utilisateur, corpus, sources juridiques. Vue d’ensemble partielle. |
| Migrations TypeORM présentes | 8 | Comptage des fichiers migration non-spec dans `backend/src/migrations`. |
| Migrations appliquées en environnement vérifié | 0 / 8 | Pas de connexion/migration/show exécuté. |
| Entités TypeORM / tables applicatives déclarées | 10 / 10 | Rapprochement statique code et DDL de migration; aucun diff du schéma réel. |
| Policies RLS explicites / testées sur PostgreSQL | 0 / 0 | Aucun `CREATE POLICY` dans les migrations; aucun test moteur/role réel. |

Les 37 routes et leurs statuts de preuve sont listés plus bas. La matrice API par collection est dans [18_FINAL_API_COMPATIBILITY.csv](18_FINAL_API_COMPATIBILITY.csv).

### État des routes React

| Section | Routes | Statut d’audit |
|---|---|---|
| Tableau de bord | `/admin`, `/admin/analytics`, `/admin/activity` | `/admin` partiel (corpus raccordé, métriques absentes); analytique et activité bloquées faute d’endpoint. |
| Administration | `/admin/users`, `/admin/users/:id`, `/admin/roles`, `/admin/permissions`, `/admin/subscriptions` | Liste et détail raccordés, runtime non testé; rôles/permissions sont des constantes frontend; abonnements bloqués. |
| IA | `/admin/ai/models`, `/admin/ai/models/:id`, `/admin/ai/versions`, `/admin/ai/training`, `/admin/ai/experiments`, `/admin/ai/deployment`, `/admin/ai/evaluation` | Bloquées faute d’API Nest correspondante. |
| Connaissances | `/admin/knowledge/corpora`, `/admin/knowledge/datasets`, `/admin/knowledge/datasets/:id`, `/admin/knowledge/documents`, `/admin/knowledge/rag`, `/admin/knowledge/indexes`, `/admin/knowledge/sources`, `/admin/knowledge/validation` | Corpus et sources raccordés, runtime non testé; autres routes bloquées faute d’API. |
| Monitoring | `/admin/monitoring/conversations`, `/admin/monitoring/feedback`, `/admin/monitoring/health`, `/admin/monitoring/api` | Bloquées faute d’API/collecteur observabilité accessible par Nest. |
| Sécurité | `/admin/security`, `/admin/security/sessions`, `/admin/security/audit`, `/admin/security/access` | Centre, journaux et policies sans endpoint; sessions dépendantes de Supabase; contrôle d’accès visible côté interface mais pas de route de lecture admin. |
| Configuration | `/admin/settings`, `/admin/settings/ai`, `/admin/settings/integrations`, `/admin/settings/notifications`, `/admin/settings/privacy`, `/admin/settings/retention` | Bloquées faute de façade Nest; les secrets de configuration ne doivent pas être exposés par l’interface. |

**Précision du décompte des pages :** les quatre vues entièrement raccordées au contrat existant sont `Users`, `UserDetails`, `Corpora` et `LegalSources`; leur intégration de service n’a pas été testée contre un serveur réel. `Overview` consomme les corpus, mais son jeu de métriques échoue car l’endpoint n’existe pas. Il n’y a donc aucune page déclarée VALIDATED.

## Chaîne réellement observée

- **Utilisateurs :** React `Users`/`UserDetails` → `usersApi` → `adminRequest` Bearer `/api/v1/admin/users[/:id]` → `AdminController` → `AdminService` → `UserEntity` (`public.user`) et insertion d’un événement dans `AdminAuditLog` (`public.admin_audit_log`). Gardes serveur : authentification, rôle `admin`, permission `users:read`, MFA AAL2. Exécution DB non vérifiée.
- **Corpus :** React `Corpora`/`CorpusStatus` → `corporaApi` → Bearer `/api/v1/admin/corpora` → `AdminController` → `AdminService` → `PublicApiService`, qui lit les sources/chunks. Un événement de lecture est aussi inséré dans `admin_audit_log`. Gardes : rôle parmi admin/ai_engineer/data_manager/legal_expert, `datasets:read`, AAL2.
- **Sources juridiques :** React `LegalSources` → `legalSourcesApi` → Bearer `/api/v1/admin/legal-sources` → `AdminController` → `AdminService` → dépôt TypeORM de `LegalSource` (`public.legal_source`) et `AdminAuditLog`. Gardes : rôles déclarés, `legal:read`, AAL2.

Toutes ces chaînes sont déduites du code, pas d’une requête live. L’insertion obligatoire dans `admin_audit_log` rend l’application de la dernière migration et les privilèges/contournements RLS prérequis au succès des GET. Ils sont inconnus à l’exécution.

## Résultat E2E navigateur

`npm.cmd run test:e2e` a lancé Playwright contre Vite local; le runner fixe l’API à `127.0.0.1:9` et certains tests interceptent des réponses simulées. Résultat : **47 réussis, 12 échoués, 5 ignorés sur 64**. Les 12 échecs sont six cas doublés desktop/mobile : cinq tests admin et un test de lecteur PDF. Les tests admin simulés n’ont pas atteint leurs interceptions, car le client exige un access token Supabase et, en mode local sans Supabase, s’arrête avec 401 avant `fetch`. Le test d’autorisation attend en plus un bouton d’invitation que la page masque en consultation seule. Le test PDF échoue sur un sélecteur non unique qui correspond à deux titres de constitution. Aucun de ces tests ne constitue une validation backend réelle.

`npm.cmd run test:e2e` backend s’est arrêté au setup : **5 suites, 0 test exécuté**, car `TEST_DATABASE_URL`/`.env.test` n’existe pas. Le setup a refusé de charger `.env`; aucune connexion ni écriture PostgreSQL n’a eu lieu.

## Authentification, autorisation et données

Le code `AuthService` vérifie le jeton avec Supabase `getUser` et `getClaims`, puis vérifie que `sub` correspond à l’utilisateur. `AuthGuard` retourne 401 sur token absent/invalide/expiré. Les guards de rôle et permission lisent les claims `app_metadata`; `MfaGuard` exige `aal2` et s’applique à tout le contrôleur admin. La configuration frontend met aussi un garde MFA de navigation. Ces contrôles sont présents dans le code et couverts en partie par des tests unitaires, mais pas vérifiés sur un projet Supabase de test.

La source de rôle `app_metadata` est distincte des tables historiques `roles` et `user-role`; les guards n’interrogent pas ces tables. La synchronisation, la révocation et l’invalidation des claims restent à tester. Les politiques RLS seules ne sont pas un contrôle RBAC confirmé pour TypeORM : le rôle DB réel peut contourner RLS, ou rendre l’écriture d’audit impossible.

La DTO admin valide page/pageSize, bornes, types de tri allowlistés, ordre ASC/DESC et filtres; `main.ts` active `whitelist`, `forbidNonWhitelisted` et `transform`. `AppModule` installe le throttler global à 100 requêtes/60 s. Helmet, CORS allowlist et Swagger limité au non-production sont visibles dans le code; aucune configuration effective d’hébergement ou TLS n’a été sondée.

## Écarts documentaires et risques relevés

1. **Filtre utilisateur `status` :** le code backend et la migration définissent ce filtre; dans la page `Users`, seul `role` est transmis, donc le statut n’est pas filtré depuis l’UI. La DTO dédiée admin borne les valeurs à `active`, `invited`, `suspended`. Le filtre reste sans preuve runtime tant que la migration n’a pas été vérifiée en base test. Voir Phase 8.6.4.
2. **MFA sur les lectures :** la matrice d’autorisation phase 8 prévoit plusieurs lectures sans AAL2; le contrôleur Nest pose `MfaGuard` sur la classe, donc les quatre GET existants exigent tous AAL2. Clarifier ce choix avec sécurité/produit et aligner le contrat.
3. **Audit admin à l’écriture :** chaque GET enregistre un événement. La table est nouvelle, RLS-enabled, sans policy; les privilèges sont révoqués aux rôles clients. Le rôle runtime et ses droits ne sont pas confirmés.
4. **Données affichées sans services :** 25 des 28 familles de ressources n’ont pas de route admin utilisable dans l’inventaire courant; le détail est au CSV. Les réponses de démo ne servent pas de preuve et le client admin les contourne.
5. **RLS :** zéro policy explicite dans les migrations. La révocation de `anon`/`authenticated` n’est pas une preuve d’isolation de l’API.
6. **IA/corpus :** l’audit général antérieur signale les endpoints AI à 503, l’absence d’embeddings/OCR, un corpus sans source démontrée éligible et le provider d’intake simulé. Ces composants ne sont pas validés par la phase admin.

## Comparaison avec les audits antérieurs

L’audit initial trouvait zéro contrôleur admin. Les phases 8.2/8.3 ont ajouté un contrôleur de quatre lectures et une migration pour statut/audit; la phase 8.4 a raccordé quatre routes frontend à ces lectures. Le chiffre d’application des migrations reste 0/8 et aucun parcours réel n’a été observé, donc la progression est du code statique et des tests unitaires, pas une preuve d’environnement. Les audits précédents demeurent des références historiques; seules les sources actuelles et les commandes de cette phase fondent les résultats ci-dessus.

