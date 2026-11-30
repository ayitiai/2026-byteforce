# Phase 8.3 — Conception du schéma administration

## Décision d’architecture

Le schéma est géré par **une seule chaîne : les migrations TypeORM** dans `backend/src/migrations`, déclarées dans `backend/src/database/data-source.ts`. Le backend conserve `synchronize: false`. Aucun `supabase/migrations/`, script SQL concurrent ou second outil de migration n’a été trouvé. La table `migrations` est la table de suivi TypeORM; son état réel n’a pas pu être consulté.

La nouvelle migration ajoute uniquement les données utilisées par l’administration backend existante ou requises par les limites consignées en Phase 8.2 : état de compte et dernière activité sur `user`, ainsi qu’un journal durable des lectures admin. Elle ne crée pas des tables génériques pour les écrans frontend sans service ou modèle backend réel.

## Modèle avant/après

| Domaine | Schéma observé | Décision Phase 8.3 |
|---|---|---|
| Identité/profil | `public.user` existe; UUID local, email, nom, password historique, `UserRole`; aucune relation démontrée vers `auth.users` | Ajouter `status` (`active`, `invited`, `suspended`) avec défaut `active`, et `lastActive TIMESTAMPTZ NULL`. Aucun FK vers Supabase Auth n’est supposé. |
| Rôles | `roles`, `user-role` existent, et `user.UserRole` duplique une représentation | Pas de nouvelle table. Le guard Nest vérifie les rôles des claims Supabase signés `app_metadata`, pas ces tables. La divergence potentielle est conservée et documentée. |
| Permissions | Vérifiées depuis `app_metadata.permissions`; aucune entité/table permission observée | Aucune table créée; aucun privilège administratif n’est piloté par un champ profil modifiable. |
| Sources / corpus | `legal_source` et `legal_source_chunk`; les corpus admin sont calculés par `PublicApiService.listCorpora()` | Pas de table corpus en doublon. Aucune table document distincte n’est justifiée par le backend actuel. |
| Dossiers / analyses | `legal_case`, `legal_case_revision`, `legal_analysis`, `legal_action_step` | Réutiliser les modèles existants. Pas de tables supplémentaires. |
| Audit admin | Les lectures Phase 8.2 n’étaient écrites que dans le logger Nest | Créer `public.admin_audit_log` pour acteur, action, type/ID de ressource et horodatage. Pas de payload de recherche, récit juridique ou contenu de ressource. |
| Conversations, notifications, activité, paramètres | Aucun modèle/service backend utilisé par les appels admin correspondants n’a été confirmé | Pas de tables spéculatives. Le journal d’audit ne prétend pas représenter une activité produit générique. |

Après la migration, le code contient **10 entités TypeORM** couvrant **10 tables métier** : les 9 existantes plus `AdminAuditLog`/`admin_audit_log`. Une seule nouvelle table est justifiée. La migration ajoute aussi deux colonnes et un index sur la table utilisateur existante.

## Intégrité et index

- `user.status` a un défaut `active` pour attribuer un état explicite aux lignes existantes sans prétendre qu’elles étaient suspendues ou en attente. Un `CHECK` limite les trois états consommés par l’écran utilisateurs. Une invitation réelle n’est pas encore implémentée.
- `user.lastActive` reste `NULL` jusqu’à ce qu’un flux backend fiable la mette à jour. Aucune date n’est rétro-construite depuis une source non vérifiée.
- `admin_audit_log.actorId` est un UUID sans FK vers `user`: les identités authentifiées Supabase et les profils locaux ne sont pas prouvés synchronisés; cette absence évite aussi d’effacer l’audit à la suppression d’un profil. Cette conception ne vérifie pas que l’acteur existe localement.
- Les index composites ciblent les lectures possibles par acteur/date et ressource/date. Pas de cascade destructive n’est ajoutée.
- Les colonnes legacy `password`, `UserRole` et les modèles existants ne sont ni supprimés ni renommés.

## RLS et privilèges

Les migrations existantes activent RLS et révoquent `anon`/`authenticated` pour les tables métier; aucune `CREATE POLICY` existante n’a été trouvée. La nouvelle table d’audit suit le défaut-deny : RLS activée, privilèges révoqués à `PUBLIC`, `anon` et `authenticated`, et **aucune policy créée**. Le flux attendu passe par les guards Nest et le rôle SQL du serveur, jamais par une policy permissive destinée au client.

Les commentaires de migrations existantes indiquent que le backend utilise `postgres`/`BYPASSRLS`; la configuration ne permet pas de confirmer le nom et les attributs du rôle de connexion en cours sans accéder à l’environnement. RLS ne protège donc pas nécessairement le serveur Nest. Avant déploiement, le rôle réel doit recevoir uniquement les privilèges SQL nécessaires et son contournement RLS doit être compris. Les vérifications Nest restent nécessaires.

## Vérification

La migration a des tests unitaires de séquence SQL via un `QueryRunner` simulé et le projet compile. **Aucune base PostgreSQL jetable explicitement identifiée n’est configurée**, donc l’application ordonnée, les contraintes, les index, le catalogue RLS, les permissions de rôles et la compatibilité physique avec une base existante ne sont pas validés. La migration n’a été appliquée à aucun environnement vérifié. Son `down` supprime les nouvelles colonnes et le journal; ce rollback ferait perdre les statuts renseignés et les événements écrits après `up`, il exige donc sauvegarde et approbation opérationnelle.
