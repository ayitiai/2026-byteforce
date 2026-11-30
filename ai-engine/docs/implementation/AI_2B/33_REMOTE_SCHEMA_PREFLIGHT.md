# AI.2B.6 — Supabase Remote Schema Preflight (READ-ONLY)

**État final : REVIEW_REQUIRED**  
**Date de collecte : 2026-11-29**  
**Portée : base Supabase DEVELOPMENT uniquement**

## Résumé de décision

L’identité du projet a été vérifiée par rapport à la référence DEVELOPMENT approuvée, et l’inventaire PostgreSQL a été collecté avec des requêtes de catalogue dans une transaction `READ ONLY`, terminée par `ROLLBACK`. Aucune migration, DDL ou DML n’a été exécutée. Les dix migrations sont en attente parce que la table TypeORM `public.migrations` existe mais ne contient aucun enregistrement. Aucun objet métier attendu par les migrations n’est présent dans `public`.

La décision est **REVIEW_REQUIRED** : les paramètres et preuves propres au projet pour les sauvegardes/PITR et la restauration dans un environnement isolé ne sont pas accessibles depuis cette connexion PostgreSQL ni dans les fichiers locaux. Une documentation générale Supabase ne prouve pas qu’une sauvegarde de ce projet existe, est récente, ou peut être restaurée. La migration n’est pas autorisée par ce préflight et n’a pas été exécutée.

## Identité, pooler et TLS

| Vérification | Résultat | Preuve |
|---|---|---|
| Projet approuvé | `mngoianmkooynrnaoawc` | Correspondance exacte entre la référence codée comme cible DEVELOPMENT approuvée, le suffixe de projet du nom d’utilisateur du pooler et la référence de `SUPABASE_URL`; aucune valeur d’identification ou secret n’est imprimé dans le journal. |
| Endpoint | Pooler Supabase partagé | Classe d’endpoint détectée par la configuration et port 5432; connexion PostgreSQL réussie via cet endpoint. |
| Base / version | `postgres`, PostgreSQL `17.12` | `current_database()` et `version()`. |
| Validation TLS client | Réussie, certificat autorisé | La configuration PostgreSQL impose `rejectUnauthorized: true`; la session Node a négocié TLS et le socket TLS a rapporté `authorized=true`. Le test a refusé l’environnement lorsque `NODE_TLS_REJECT_UNAUTHORIZED=0`; cette variable a été retirée du processus de préflight, sans changement système. |
| TLS côté serveur PostgreSQL | `pg_stat_ssl.ssl=false` vu à travers le pooler | Ce champ concerne la connexion serveur observée par le backend; il ne remplace pas le résultat du socket TLS validé côté client et peut refléter la terminaison TLS du pooler. Le client a néanmoins vérifié le certificat de l’endpoint auquel il s’est connecté. |
| Cible non-production | Cohérente avec la référence DEVELOPMENT approuvée | La référence a correspondu à la cible convenue. Aucune connexion staging ou production n’a été utilisée. |

**Limite de preuve :** le préflight constate l’identité de projet configurée et utilisée, mais ne peut prouver indépendamment le libellé « DEVELOPMENT » dans l’interface Dashboard. La référence correspond à celle approuvée précédemment pour DEVELOPMENT.

## Méthode et périmètre de l’inventaire

Le script temporaire de collecte a vérifié l’identité avant connexion, exigé TLS strict, ouvert `BEGIN READ ONLY`, puis interrogé uniquement les catalogues PostgreSQL et `information_schema`. Il a collecté les schémas et ACL, relations, colonnes, extensions, types, contraintes, index, politiques RLS, privilèges de relations/schémas et attributs des rôles. Le fichier JSON temporaire de collecte n’est pas conservé dans le dépôt afin d’éviter d’y laisser un export système volumineux.

Inventaire au moment du relevé : **44 schémas catalogués**, **199 entrées de relations** (dont index, séquences et types composites), **459 colonnes**, **60 types**, **143 contraintes**, **148 index**, **0 politique RLS** et **1 016 lignes de privilèges de relations**. Les schémas temporaires `pg_temp_*`/`pg_toast_temp_*` sont éphémères. Les objets des schémas gérés par Supabase (Auth, Realtime, Storage, Vault, etc.) sont présents; ils ne sont pas des objets applicatifs de ces migrations.

### Schémas et objets pertinents

- `public` : table `migrations`, index primaire `PK_8c82d7f526340ab734260ea46be`, séquence `migrations_id_seq`. C’est tout le contenu de `public` observé (3 entrées de relations). Il n’y a pas de table, vue ou séquence métier du projet.
- `extensions` : extensions `pg_stat_statements` 1.11, `pgcrypto` 1.3 et `uuid-ossp` 1.1. **Aucune extension `vector` n’est installée** dans aucun schéma.
- Autres objets persistants gérés par Supabase : `auth` (27 tables/vues et 112 index), `realtime` (3 tables/vues, 6 index et séquence), `storage` (10 tables/vues et 27 index), `vault` (2 tables/vues et 2 index); `extensions` inclut également les types composites des extensions. Ces composants expliquent la présence d’un schéma non vide sans indiquer que les tables métier du projet existent.

### Colonnes, types, contraintes et index de `public`

`public.migrations` est détenue par `postgres` et contient exactement :

| Colonne | Type | Nullable | Valeur par défaut |
|---|---|---:|---|
| `id` | integer | non | `nextval('migrations_id_seq'::regclass)` |
| `timestamp` | bigint | non | aucune |
| `name` | character varying | non | aucune |

Contrainte : clé primaire `PK_8c82d7f526340ab734260ea46be` sur `id`. Index : même nom, index B-tree unique sur `id`. Aucune FK, enum métier ou autre contrainte de `public` n’a été constatée. Aucun type `vector` n’existe dans `extensions` ni dans les colonnes. Les types énumérés recensés sont ceux des schémas Supabase `auth`, `realtime` et `storage`; aucun enum du projet n’existe en `public`.

### RLS et privilèges

Aucune politique RLS n’a été retournée par le catalogue. RLS n’est activée ni forcée sur `public.migrations`; la séquence n’est pas une table soumise à RLS. La table et sa séquence ont des privilèges attribués à `anon`, `authenticated`, `service_role` et `postgres` (aucun privilège grantable observé); le schéma `public` autorise `USAGE` à `PUBLIC`, `anon`, `authenticated`, `postgres` et `service_role`, et `CREATE` à `pg_database_owner`. C’est un état préexistant notable : les migrations 2 et 9 entendent activer RLS et révoquer les droits de rôles clients sur `public.migrations`. Aucun objet métier auquel elles s’appliquent n’est présent actuellement.

Les rôles observés sont `anon`, `authenticated`, `postgres` et `service_role`; `postgres` et `service_role` ont `BYPASSRLS`. Cette observation concerne les attributs PostgreSQL retournés, pas les règles applicatives ni les accès API.

## Comparaison des dix migrations locales

La source examinée est `backend/src/migrations`; les migrations `.spec.ts` ne sont pas comptées. Les dix classes ci-dessous sont celles affichées en attente par `TypeORM migration:show` et aucune entrée correspondante n’a été lue dans `public.migrations`.

| # | Migration | Objets/effets prévus (`up`) | État distant et dépendances | Risque / opération à noter |
|---:|---|---|---|---|
| 1 | `1794847931041-InitialLegalCaseModel` | Crée `roles`, `user-role`, `user`, `legal_case_revision`, `legal_case`; quatre enums `legal_case_*`; index et clés étrangères. Utilise `uuid_generate_v4()`. | Tables et enums absents. `uuid-ossp` existe déjà dans `extensions`; vérifier que le `search_path` de l’exécution permet la résolution de `uuid_generate_v4()`. | Création de schéma, aucun transfert de données dans `up`. `down` supprime tables, index et enums. |
| 2 | `1794859226830-SecurePublicSchemaRLS` | Active RLS et révoque `anon`/`authenticated` sur `user`, `user-role`, `roles`, `legal_case`, `legal_case_revision` et `migrations`. | Seul `public.migrations` existe parmi les cibles. RLS actuellement désactivée et droits clients présents sur cette table. Les cinq tables métier attendues manquent tant que la migration 1 n’est pas exécutée. | Changement d’accès; aucun policy n’est créée (« deny by default »). Le `down` accorde ALL à `anon`/`authenticated` puis désactive RLS. Ne pas l’utiliser sans revue. |
| 3 | `1794871317453-KnowledgeBaseModel` | Crée enums source, `legal_source` et `legal_source_chunk`, index, FK `chunk -> source`, RLS et révocations. | Toutes ces tables/enums absents; dépend du type `legal_case_jurisdiction_enum` de #1. `uuid-ossp` est présent. | Création de schéma. Le `down` supprime tables, index et enums. |
| 4 | `1794873886182-LegalSourceFullTextSearch` | Ajoute la colonne générée `searchVector` (`tsvector`, config française) et l’index GIN à `legal_source_chunk`. | Table et colonne absentes; dépend de #3. | Calcul/stockage de l’indexation lors de la création. `down` retire colonne et index. |
| 5 | `1794875000000-LegalSourceVerificationMetadata` | Ajoute `verifiedAt`, `verifiedBy`, `verificationStatus` (DEFAULT `pending`) à `legal_source`. | Table et colonnes absentes; dépend de #3. | DEFAULT appliqué à d’éventuelles lignes déjà présentes; aucune ligne métier n’est visible dans `public` à ce stade. `down` supprime les colonnes. |
| 6 | `1794876000000-LegalAnalysisPersistence` | Crée `legal_analysis`, `legal_action_step`, checks, index et FK vers `user`, `legal_case`, `legal_analysis`; active RLS et révoque les rôles clients. | Les deux tables absentes; dépend de #1. | Création de schéma. `down` supprime les deux tables. |
| 7 | `1794876500000-LegalAnalysisOwnerCaseIntegrity` | Ajoute la contrainte unique `(legal_case.id, legal_case.user-id)` et FK composite propriétaire/cas à `legal_analysis`. | Contraintes/tables absentes; dépend de #1 et #6. | Une validation de FK pourrait échouer si des données préexistantes ne respectent pas l’intégrité; aucune ligne de ces tables n’a été observée parce qu’elles n’existent pas. |
| 8 | `1794877000000-AdminAccountLifecycleAndAudit` | Ajoute `user.status`, check, `user.lastActive`, index et la table `admin_audit_log` avec index, RLS et révocations. | `user` et les objets cibles absents; dépend de #1. | DEFAULT `active` pour des lignes préexistantes éventuelles; `down` supprime la table et les colonnes. |
| 9 | `1794878000000-EnforceBackendOnlyDataAccess` | Active RLS et révoque `PUBLIC`, `anon`, `authenticated` sur 11 tables, y compris `migrations`, et aucune policy n’est créée. | Seule cible existante : `public.migrations`; elle a actuellement RLS désactivée et des privilèges clients. Les 10 autres cibles métier listées dans le fichier sont absentes avant #1/#3/#6/#8. | Change l’accès de la table d’historique TypeORM; le `down` refuse explicitement le rollback automatique. L’ordre après les migrations créant toutes les cibles est requis. |
| 10 | `1794879000000-LegalChunkEmbeddings` | Crée le schéma `extensions` si absent, installe pgvector dans ce schéma si absent, puis crée `legal_chunk_embeddings` avec `extensions.vector(384)`, contraintes, FK restrictive vers `legal_source_chunk`, index, RLS et révocations. | `extensions` existe mais `vector` n’est installé dans aucun schéma; table et colonne absentes. `legal_source_chunk` est absent et doit provenir de #3. La migration échoue volontairement si vector est installé ailleurs; ce cas n’est pas observé actuellement. | Installation d’extension/DDL (lorsqu’elle sera autorisée) et nouvelle table. FK `ON DELETE RESTRICT`; dimension 384, normalisation `l2`, checksum hexadécimal de 64 caractères. Le `down` supprime la table et laisse l’extension installée. Confirmer la disponibilité/permission Supabase de l’extension avant exécution. |

### Conflits et risques d’ordre

- Aucun nom de table métier, enum ou index défini par les migrations n’est déjà utilisé dans `public`; aucun chevauchement métier n’a été relevé dans les autres schémas Supabase inspectés.
- La table préexistante `public.migrations` est le seul objet applicatif ressemblant à une cible. Elle correspond au registre TypeORM attendu et est vide. Son état actuel (pas de RLS, grants à des rôles API) diffère de la cible des migrations 2 et 9.
- Toutes les tables attendues sont créées en ordre cohérent par les migrations 1, 3 et 6; les migrations 4/5 dépendent de #3, #7 de #1+#6, #8 de #1, #9 de toutes ses cibles, #10 de #3. Ne pas réordonner.
- Les méthodes `down` des migrations créatrices suppriment des tables/colonnes/types et donc les données qui y seraient stockées. La migration 2 restaure des grants larges; la migration 9 refuse le rollback. Aucun `down` n’a été lancé.
- `uuid-ossp` préinstallée réduit le risque de disponibilité de la fonction mais le `search_path` connecté est `"$user", public, extensions`; il faut confirmer les paramètres effectifs TypeORM et la résolution du type vector avant exécution. `extensions.vector(384)` n’est pas utilisable actuellement puisque pgvector est absent.

## Historique TypeORM et raison des dix migrations en attente

`public.migrations` existe avec la structure TypeORM classique (`id`, `timestamp`, `name`) et aucune ligne. TypeORM a aussi déclaré les dix classes locales en attente lors du relevé précédent. Ceci explique les dix migrations pending : aucun nom/timestamp local n’est enregistré dans le registre distant. Ce constat n’est pas déduit du seul état « pending »; il est cohérent avec l’inspection cataloguée qui ne trouve aucune des tables/enums métier créées par les migrations 1 à 10.

Les registres `auth.schema_migrations`, `realtime.schema_migrations` et `storage.migrations` appartiennent aux services Supabase; ils ne sont pas le registre `public.migrations` de TypeORM. Aucune ligne TypeORM n’a été insérée ou modifiée.

## Sauvegarde et récupération

**Preuve projet spécifique accessible : aucune.** La connexion PostgreSQL ne fournit pas la preuve qu’un backup journalier précis existe, la conservation applicable au plan, l’activation PITR, sa fenêtre de récupération courante, ni qu’une restauration a été testée dans un projet isolé. Le Dashboard Supabase et son API de gestion n’étaient pas disponibles dans cette session; aucun backup ni restauration n’a été lancé.

La documentation officielle explique que les sauvegardes journalières dépendent du plan et que PITR est une option séparée; elle précise également les modalités de restauration et indique de restaurer vers un nouveau projet pour préserver la base actuelle. Cette documentation décrit des capacités générales et ne confirme pas l’éligibilité ou l’état du projet `mngoianmkooynrnaoawc` : [Sauvegardes de base de données Supabase](https://supabase.com/docs/guides/platform/backups), [restaurer vers un nouveau projet](https://supabase.com/docs/guides/platform/clone-project). Une sauvegarde logique exportée avec Supabase CLI/`pg_dump` est aussi possible selon la documentation, mais aucun export n’a été produit ni restauré ici.

Avant de considérer une stratégie de récupération vérifiée, un opérateur doit confirmer dans le Dashboard/API pour ce projet : plan et dernière sauvegarde disponible, mode physique/logique, rétention, activation PITR et fenêtre de récupération si applicable; puis confirmer qu’une restauration peut être faite vers un projet DEVELOPMENT isolé et documenter ses étapes/limites. Les fichiers Storage sont distincts des données PostgreSQL et ne sont pas restaurés par une simple restauration de base, selon la documentation Supabase.

## Questions non résolues

1. Le projet a-t-il une sauvegarde réellement disponible et récente, et quel est son point de restauration?
2. PITR est-il activé, et quels sont les points de récupération actuellement affichés?
3. L’opérateur a-t-il accès au Dashboard pour effectuer une restauration vers un projet isolé et vérifier la procédure?
4. Le rôle effectif et le `search_path` utilisés par TypeORM résoudront-ils correctement `uuid_generate_v4()` et `extensions.vector` après installation autorisée?
5. L’extension pgvector est-elle activable dans ce projet/plan/région via le rôle d’exécution prévu?

## Conclusion

**REVIEW_REQUIRED** — la cible DEVELOPMENT et l’état du schéma ont été contrôlés, sans conflit de tables métier détecté, mais la stratégie de sauvegarde et de récupération propre au projet n’a pas pu être vérifiée. L’exécution des migrations n’est pas autorisée par ce rapport. La base distante est restée inchangée : seules des requêtes de catalogue en transaction read-only ont été effectuées; aucun `migration:run`, `migration:revert`, `synchronize`, DDL, DML, installation d’extension, changement de réglage Supabase, backup ou restauration n’a eu lieu.

## Annexe — Inventaire catalogué complet

Les tableaux ci-dessous retranscrivent les lignes capturées dans les catalogues (hors secrets/identifiants de connexion). Les schémas temporaires sont ceux visibles durant cette session et peuvent disparaître. `relkind` suit les codes PostgreSQL (`r` table, `p` table partitionnée, `v` vue, `m` vue matérialisée, `f` table étrangère, `i` index, `S` séquence, `c` type composite).

### Relations

| Schéma | Relation | Type | Propriétaire | RLS | RLS forcée |
|---|---|---|---|---:|---:|
| auth | amr_id_pk | i | supabase_auth_admin | False | False |
| auth | audit_log_entries | r | supabase_auth_admin | True | False |
| auth | audit_log_entries_pkey | i | supabase_auth_admin | False | False |
| auth | audit_logs_instance_id_idx | i | supabase_auth_admin | False | False |
| auth | confirmation_token_idx | i | supabase_auth_admin | False | False |
| auth | custom_oauth_providers | r | supabase_auth_admin | False | False |
| auth | custom_oauth_providers_created_at_idx | i | supabase_auth_admin | False | False |
| auth | custom_oauth_providers_enabled_idx | i | supabase_auth_admin | False | False |
| auth | custom_oauth_providers_identifier_idx | i | supabase_auth_admin | False | False |
| auth | custom_oauth_providers_identifier_key | i | supabase_auth_admin | False | False |
| auth | custom_oauth_providers_pkey | i | supabase_auth_admin | False | False |
| auth | custom_oauth_providers_provider_type_idx | i | supabase_auth_admin | False | False |
| auth | email_change_token_current_idx | i | supabase_auth_admin | False | False |
| auth | email_change_token_new_idx | i | supabase_auth_admin | False | False |
| auth | factor_id_created_at_idx | i | supabase_auth_admin | False | False |
| auth | flow_state | r | supabase_auth_admin | True | False |
| auth | flow_state_created_at_idx | i | supabase_auth_admin | False | False |
| auth | flow_state_pkey | i | supabase_auth_admin | False | False |
| auth | identities | r | supabase_auth_admin | True | False |
| auth | identities_email_idx | i | supabase_auth_admin | False | False |
| auth | identities_pkey | i | supabase_auth_admin | False | False |
| auth | identities_provider_id_provider_unique | i | supabase_auth_admin | False | False |
| auth | identities_user_id_idx | i | supabase_auth_admin | False | False |
| auth | idx_auth_code | i | supabase_auth_admin | False | False |
| auth | idx_oauth_client_states_created_at | i | supabase_auth_admin | False | False |
| auth | idx_user_id_auth_method | i | supabase_auth_admin | False | False |
| auth | idx_users_created_at_desc | i | supabase_auth_admin | False | False |
| auth | idx_users_email | i | supabase_auth_admin | False | False |
| auth | idx_users_last_sign_in_at_desc | i | supabase_auth_admin | False | False |
| auth | idx_users_name | i | supabase_auth_admin | False | False |
| auth | instances | r | supabase_auth_admin | True | False |
| auth | instances_pkey | i | supabase_auth_admin | False | False |
| auth | mfa_amr_claims | r | supabase_auth_admin | True | False |
| auth | mfa_amr_claims_session_id_authentication_method_pkey | i | supabase_auth_admin | False | False |
| auth | mfa_challenge_created_at_idx | i | supabase_auth_admin | False | False |
| auth | mfa_challenges | r | supabase_auth_admin | True | False |
| auth | mfa_challenges_pkey | i | supabase_auth_admin | False | False |
| auth | mfa_factors | r | supabase_auth_admin | True | False |
| auth | mfa_factors_last_challenged_at_key | i | supabase_auth_admin | False | False |
| auth | mfa_factors_pkey | i | supabase_auth_admin | False | False |
| auth | mfa_factors_user_friendly_name_unique | i | supabase_auth_admin | False | False |
| auth | mfa_factors_user_id_idx | i | supabase_auth_admin | False | False |
| auth | mfa_recovery_code_sets | r | supabase_auth_admin | False | False |
| auth | mfa_recovery_code_sets_mfa_factor_id_key | i | supabase_auth_admin | False | False |
| auth | mfa_recovery_code_sets_pkey | i | supabase_auth_admin | False | False |
| auth | mfa_recovery_code_sets_user_id_key | i | supabase_auth_admin | False | False |
| auth | mfa_recovery_codes | r | supabase_auth_admin | False | False |
| auth | mfa_recovery_codes_pkey | i | supabase_auth_admin | False | False |
| auth | mfa_recovery_codes_set_id_idx | i | supabase_auth_admin | False | False |
| auth | oauth_auth_pending_exp_idx | i | supabase_auth_admin | False | False |
| auth | oauth_authorizations | r | supabase_auth_admin | False | False |
| auth | oauth_authorizations_authorization_code_key | i | supabase_auth_admin | False | False |
| auth | oauth_authorizations_authorization_id_key | i | supabase_auth_admin | False | False |
| auth | oauth_authorizations_pkey | i | supabase_auth_admin | False | False |
| auth | oauth_client_states | r | supabase_auth_admin | False | False |
| auth | oauth_client_states_pkey | i | supabase_auth_admin | False | False |
| auth | oauth_clients | r | supabase_auth_admin | False | False |
| auth | oauth_clients_deleted_at_idx | i | supabase_auth_admin | False | False |
| auth | oauth_clients_pkey | i | supabase_auth_admin | False | False |
| auth | oauth_consents | r | supabase_auth_admin | False | False |
| auth | oauth_consents_active_client_idx | i | supabase_auth_admin | False | False |
| auth | oauth_consents_active_user_client_idx | i | supabase_auth_admin | False | False |
| auth | oauth_consents_pkey | i | supabase_auth_admin | False | False |
| auth | oauth_consents_user_client_unique | i | supabase_auth_admin | False | False |
| auth | oauth_consents_user_order_idx | i | supabase_auth_admin | False | False |
| auth | one_time_tokens | r | supabase_auth_admin | True | False |
| auth | one_time_tokens_link_token_hash_hash_idx | i | supabase_auth_admin | False | False |
| auth | one_time_tokens_pkey | i | supabase_auth_admin | False | False |
| auth | one_time_tokens_relates_to_hash_idx | i | supabase_auth_admin | False | False |
| auth | one_time_tokens_token_hash_hash_idx | i | supabase_auth_admin | False | False |
| auth | one_time_tokens_user_id_token_type_key | i | supabase_auth_admin | False | False |
| auth | reauthentication_token_idx | i | supabase_auth_admin | False | False |
| auth | recovery_token_idx | i | supabase_auth_admin | False | False |
| auth | refresh_tokens | r | supabase_auth_admin | True | False |
| auth | refresh_tokens_id_seq | S | supabase_auth_admin | False | False |
| auth | refresh_tokens_instance_id_idx | i | supabase_auth_admin | False | False |
| auth | refresh_tokens_instance_id_user_id_idx | i | supabase_auth_admin | False | False |
| auth | refresh_tokens_parent_idx | i | supabase_auth_admin | False | False |
| auth | refresh_tokens_pkey | i | supabase_auth_admin | False | False |
| auth | refresh_tokens_session_id_revoked_idx | i | supabase_auth_admin | False | False |
| auth | refresh_tokens_token_unique | i | supabase_auth_admin | False | False |
| auth | refresh_tokens_updated_at_idx | i | supabase_auth_admin | False | False |
| auth | saml_providers | r | supabase_auth_admin | True | False |
| auth | saml_providers_entity_id_key | i | supabase_auth_admin | False | False |
| auth | saml_providers_pkey | i | supabase_auth_admin | False | False |
| auth | saml_providers_sso_provider_id_idx | i | supabase_auth_admin | False | False |
| auth | saml_relay_states | r | supabase_auth_admin | True | False |
| auth | saml_relay_states_created_at_idx | i | supabase_auth_admin | False | False |
| auth | saml_relay_states_for_email_idx | i | supabase_auth_admin | False | False |
| auth | saml_relay_states_pkey | i | supabase_auth_admin | False | False |
| auth | saml_relay_states_sso_provider_id_idx | i | supabase_auth_admin | False | False |
| auth | schema_migrations | r | supabase_auth_admin | True | False |
| auth | schema_migrations_pkey | i | supabase_auth_admin | False | False |
| auth | scim_tokens | r | supabase_auth_admin | False | False |
| auth | scim_tokens_expires_at_idx | i | supabase_auth_admin | False | False |
| auth | scim_tokens_pkey | i | supabase_auth_admin | False | False |
| auth | scim_tokens_revoked_at_idx | i | supabase_auth_admin | False | False |
| auth | scim_tokens_sso_provider_id_idx | i | supabase_auth_admin | False | False |
| auth | scim_tokens_token_hash_key | i | supabase_auth_admin | False | False |
| auth | scim_users | r | supabase_auth_admin | False | False |
| auth | scim_users_created_at_idx | i | supabase_auth_admin | False | False |
| auth | scim_users_deleted_at_idx | i | supabase_auth_admin | False | False |
| auth | scim_users_external_id_key | i | supabase_auth_admin | False | False |
| auth | scim_users_id_idx | i | supabase_auth_admin | False | False |
| auth | scim_users_pkey | i | supabase_auth_admin | False | False |
| auth | scim_users_sso_provider_id_idx | i | supabase_auth_admin | False | False |
| auth | scim_users_updated_at_idx | i | supabase_auth_admin | False | False |
| auth | scim_users_user_id_idx | i | supabase_auth_admin | False | False |
| auth | scim_users_user_name_idx | i | supabase_auth_admin | False | False |
| auth | scim_users_user_name_key | i | supabase_auth_admin | False | False |
| auth | sessions | r | supabase_auth_admin | True | False |
| auth | sessions_not_after_idx | i | supabase_auth_admin | False | False |
| auth | sessions_oauth_client_id_idx | i | supabase_auth_admin | False | False |
| auth | sessions_pkey | i | supabase_auth_admin | False | False |
| auth | sessions_user_id_idx | i | supabase_auth_admin | False | False |
| auth | sso_domains | r | supabase_auth_admin | True | False |
| auth | sso_domains_domain_idx | i | supabase_auth_admin | False | False |
| auth | sso_domains_pkey | i | supabase_auth_admin | False | False |
| auth | sso_domains_sso_provider_id_idx | i | supabase_auth_admin | False | False |
| auth | sso_providers | r | supabase_auth_admin | True | False |
| auth | sso_providers_pkey | i | supabase_auth_admin | False | False |
| auth | sso_providers_resource_id_idx | i | supabase_auth_admin | False | False |
| auth | sso_providers_resource_id_pattern_idx | i | supabase_auth_admin | False | False |
| auth | unique_phone_factor_per_user | i | supabase_auth_admin | False | False |
| auth | user_id_created_at_idx | i | supabase_auth_admin | False | False |
| auth | users | r | supabase_auth_admin | True | False |
| auth | users_email_partial_key | i | supabase_auth_admin | False | False |
| auth | users_instance_id_email_idx | i | supabase_auth_admin | False | False |
| auth | users_instance_id_idx | i | supabase_auth_admin | False | False |
| auth | users_is_anonymous_idx | i | supabase_auth_admin | False | False |
| auth | users_phone_key | i | supabase_auth_admin | False | False |
| auth | users_pkey | i | supabase_auth_admin | False | False |
| auth | webauthn_challenges | r | supabase_auth_admin | False | False |
| auth | webauthn_challenges_expires_at_idx | i | supabase_auth_admin | False | False |
| auth | webauthn_challenges_pkey | i | supabase_auth_admin | False | False |
| auth | webauthn_challenges_user_id_idx | i | supabase_auth_admin | False | False |
| auth | webauthn_credentials | r | supabase_auth_admin | False | False |
| auth | webauthn_credentials_credential_id_key | i | supabase_auth_admin | False | False |
| auth | webauthn_credentials_pkey | i | supabase_auth_admin | False | False |
| auth | webauthn_credentials_user_id_idx | i | supabase_auth_admin | False | False |
| extensions | pg_stat_statements | v | postgres | False | False |
| extensions | pg_stat_statements_info | v | postgres | False | False |
| public | PK_8c82d7f526340ab734260ea46be | i | postgres | False | False |
| public | migrations | r | postgres | False | False |
| public | migrations_id_seq | S | postgres | False | False |
| realtime | ix_realtime_subscription_entity | i | supabase_realtime_admin | False | False |
| realtime | messages | p | supabase_realtime_admin | True | False |
| realtime | messages_pkey | I | supabase_realtime_admin | False | False |
| realtime | messages_replay_index | I | supabase_realtime_admin | False | False |
| realtime | pk_subscription | i | supabase_realtime_admin | False | False |
| realtime | schema_migrations | r | supabase_admin | False | False |
| realtime | schema_migrations_pkey | i | supabase_admin | False | False |
| realtime | subscription | r | supabase_realtime_admin | False | False |
| realtime | subscription_id_seq | S | supabase_realtime_admin | False | False |
| realtime | subscription_subscription_id_entity_filters_hash_key | i | supabase_realtime_admin | False | False |
| realtime | user_defined_filter | c | supabase_realtime_admin | False | False |
| realtime | wal_column | c | supabase_realtime_admin | False | False |
| realtime | wal_rls | c | supabase_realtime_admin | False | False |
| storage | bname | i | supabase_storage_admin | False | False |
| storage | bucket_lifecycle_states | r | supabase_storage_admin | True | False |
| storage | bucket_lifecycle_states_due_idx | i | supabase_storage_admin | False | False |
| storage | bucket_lifecycle_states_pkey | i | supabase_storage_admin | False | False |
| storage | buckets | r | supabase_storage_admin | True | False |
| storage | buckets_analytics | r | supabase_storage_admin | True | False |
| storage | buckets_analytics_pkey | i | supabase_storage_admin | False | False |
| storage | buckets_analytics_unique_name_idx | i | supabase_storage_admin | False | False |
| storage | buckets_pkey | i | supabase_storage_admin | False | False |
| storage | buckets_vectors | r | supabase_storage_admin | True | False |
| storage | buckets_vectors_pkey | i | supabase_storage_admin | False | False |
| storage | idx_multipart_uploads_list | i | supabase_storage_admin | False | False |
| storage | idx_multipart_uploads_parts_upload_part | i | supabase_storage_admin | False | False |
| storage | idx_objects_bucket_id_name | i | supabase_storage_admin | False | False |
| storage | idx_objects_bucket_id_name_lower | i | supabase_storage_admin | False | False |
| storage | idx_objects_current_version | i | supabase_storage_admin | False | False |
| storage | idx_objects_delete_markers | i | supabase_storage_admin | False | False |
| storage | idx_objects_null_version | i | supabase_storage_admin | False | False |
| storage | lifecycle_abandoned_artifacts | r | supabase_storage_admin | True | False |
| storage | lifecycle_abandoned_artifacts_attempted_at_idx | i | supabase_storage_admin | False | False |
| storage | lifecycle_abandoned_artifacts_pkey | i | supabase_storage_admin | False | False |
| storage | migrations | r | supabase_storage_admin | True | False |
| storage | migrations_name_key | i | supabase_storage_admin | False | False |
| storage | migrations_pkey | i | supabase_storage_admin | False | False |
| storage | name_prefix_search | i | supabase_storage_admin | False | False |
| storage | objects | r | supabase_storage_admin | True | False |
| storage | objects_archived_due_idx | i | supabase_storage_admin | False | False |
| storage | objects_archived_order_uq | i | supabase_storage_admin | False | False |
| storage | objects_bucket_id_name_version_key | i | supabase_storage_admin | False | False |
| storage | objects_pkey | i | supabase_storage_admin | False | False |
| storage | s3_multipart_uploads | r | supabase_storage_admin | True | False |
| storage | s3_multipart_uploads_parts | r | supabase_storage_admin | True | False |
| storage | s3_multipart_uploads_parts_pkey | i | supabase_storage_admin | False | False |
| storage | s3_multipart_uploads_pkey | i | supabase_storage_admin | False | False |
| storage | vector_indexes | r | supabase_storage_admin | True | False |
| storage | vector_indexes_name_bucket_id_idx | i | supabase_storage_admin | False | False |
| storage | vector_indexes_pkey | i | supabase_storage_admin | False | False |
| vault | decrypted_secrets | v | supabase_admin | False | False |
| vault | secrets | r | supabase_admin | False | False |
| vault | secrets_name_idx | i | supabase_admin | False | False |
| vault | secrets_pkey | i | supabase_admin | False | False |

### Toutes les colonnes

| Schéma | Relation | # | Colonne | Type | Nullable | Défaut | Identité | Génération |
|---|---|---:|---|---|---:|---|---|---|
| auth | audit_log_entries | 1 | instance_id | uuid | True |  |  |  |
| auth | audit_log_entries | 2 | id | uuid | False |  |  |  |
| auth | audit_log_entries | 3 | payload | json | True |  |  |  |
| auth | audit_log_entries | 4 | created_at | timestamp with time zone | True |  |  |  |
| auth | audit_log_entries | 5 | ip_address | character varying(64) | False | ''::character varying |  |  |
| auth | custom_oauth_providers | 1 | id | uuid | False | gen_random_uuid() |  |  |
| auth | custom_oauth_providers | 2 | provider_type | text | False |  |  |  |
| auth | custom_oauth_providers | 3 | identifier | text | False |  |  |  |
| auth | custom_oauth_providers | 4 | name | text | False |  |  |  |
| auth | custom_oauth_providers | 5 | client_id | text | False |  |  |  |
| auth | custom_oauth_providers | 6 | client_secret | text | False |  |  |  |
| auth | custom_oauth_providers | 7 | acceptable_client_ids | text[] | False | '{}'::text[] |  |  |
| auth | custom_oauth_providers | 8 | scopes | text[] | False | '{}'::text[] |  |  |
| auth | custom_oauth_providers | 9 | pkce_enabled | boolean | False | true |  |  |
| auth | custom_oauth_providers | 10 | attribute_mapping | jsonb | False | '{}'::jsonb |  |  |
| auth | custom_oauth_providers | 11 | authorization_params | jsonb | False | '{}'::jsonb |  |  |
| auth | custom_oauth_providers | 12 | enabled | boolean | False | true |  |  |
| auth | custom_oauth_providers | 13 | email_optional | boolean | False | false |  |  |
| auth | custom_oauth_providers | 14 | issuer | text | True |  |  |  |
| auth | custom_oauth_providers | 15 | discovery_url | text | True |  |  |  |
| auth | custom_oauth_providers | 16 | skip_nonce_check | boolean | False | false |  |  |
| auth | custom_oauth_providers | 17 | cached_discovery | jsonb | True |  |  |  |
| auth | custom_oauth_providers | 18 | discovery_cached_at | timestamp with time zone | True |  |  |  |
| auth | custom_oauth_providers | 19 | authorization_url | text | True |  |  |  |
| auth | custom_oauth_providers | 20 | token_url | text | True |  |  |  |
| auth | custom_oauth_providers | 21 | userinfo_url | text | True |  |  |  |
| auth | custom_oauth_providers | 22 | jwks_uri | text | True |  |  |  |
| auth | custom_oauth_providers | 23 | created_at | timestamp with time zone | False | now() |  |  |
| auth | custom_oauth_providers | 24 | updated_at | timestamp with time zone | False | now() |  |  |
| auth | custom_oauth_providers | 25 | custom_claims_allowlist | text[] | False | '{}'::text[] |  |  |
| auth | custom_oauth_providers | 26 | client_auth_method | text | False | 'client_secret'::text |  |  |
| auth | custom_oauth_providers | 27 | client_assertion_audience | text | True |  |  |  |
| auth | flow_state | 1 | id | uuid | False |  |  |  |
| auth | flow_state | 2 | user_id | uuid | True |  |  |  |
| auth | flow_state | 3 | auth_code | text | True |  |  |  |
| auth | flow_state | 4 | code_challenge_method | auth.code_challenge_method | True |  |  |  |
| auth | flow_state | 5 | code_challenge | text | True |  |  |  |
| auth | flow_state | 6 | provider_type | text | False |  |  |  |
| auth | flow_state | 7 | provider_access_token | text | True |  |  |  |
| auth | flow_state | 8 | provider_refresh_token | text | True |  |  |  |
| auth | flow_state | 9 | created_at | timestamp with time zone | True |  |  |  |
| auth | flow_state | 10 | updated_at | timestamp with time zone | True |  |  |  |
| auth | flow_state | 11 | authentication_method | text | False |  |  |  |
| auth | flow_state | 12 | auth_code_issued_at | timestamp with time zone | True |  |  |  |
| auth | flow_state | 13 | invite_token | text | True |  |  |  |
| auth | flow_state | 14 | referrer | text | True |  |  |  |
| auth | flow_state | 15 | oauth_client_state_id | uuid | True |  |  |  |
| auth | flow_state | 16 | linking_target_id | uuid | True |  |  |  |
| auth | flow_state | 17 | email_optional | boolean | False | false |  |  |
| auth | identities | 1 | provider_id | text | False |  |  |  |
| auth | identities | 2 | user_id | uuid | False |  |  |  |
| auth | identities | 3 | identity_data | jsonb | False |  |  |  |
| auth | identities | 4 | provider | text | False |  |  |  |
| auth | identities | 5 | last_sign_in_at | timestamp with time zone | True |  |  |  |
| auth | identities | 6 | created_at | timestamp with time zone | True |  |  |  |
| auth | identities | 7 | updated_at | timestamp with time zone | True |  |  |  |
| auth | identities | 8 | email | text | True | lower((identity_data ->> 'email'::text)) |  | s |
| auth | identities | 9 | id | uuid | False | gen_random_uuid() |  |  |
| auth | instances | 1 | id | uuid | False |  |  |  |
| auth | instances | 2 | uuid | uuid | True |  |  |  |
| auth | instances | 3 | raw_base_config | text | True |  |  |  |
| auth | instances | 4 | created_at | timestamp with time zone | True |  |  |  |
| auth | instances | 5 | updated_at | timestamp with time zone | True |  |  |  |
| auth | mfa_amr_claims | 1 | session_id | uuid | False |  |  |  |
| auth | mfa_amr_claims | 2 | created_at | timestamp with time zone | False |  |  |  |
| auth | mfa_amr_claims | 3 | updated_at | timestamp with time zone | False |  |  |  |
| auth | mfa_amr_claims | 4 | authentication_method | text | False |  |  |  |
| auth | mfa_amr_claims | 5 | id | uuid | False |  |  |  |
| auth | mfa_challenges | 1 | id | uuid | False |  |  |  |
| auth | mfa_challenges | 2 | factor_id | uuid | False |  |  |  |
| auth | mfa_challenges | 3 | created_at | timestamp with time zone | False |  |  |  |
| auth | mfa_challenges | 4 | verified_at | timestamp with time zone | True |  |  |  |
| auth | mfa_challenges | 5 | ip_address | inet | False |  |  |  |
| auth | mfa_challenges | 6 | otp_code | text | True |  |  |  |
| auth | mfa_challenges | 7 | web_authn_session_data | jsonb | True |  |  |  |
| auth | mfa_factors | 1 | id | uuid | False |  |  |  |
| auth | mfa_factors | 2 | user_id | uuid | False |  |  |  |
| auth | mfa_factors | 3 | friendly_name | text | True |  |  |  |
| auth | mfa_factors | 4 | factor_type | auth.factor_type | False |  |  |  |
| auth | mfa_factors | 5 | status | auth.factor_status | False |  |  |  |
| auth | mfa_factors | 6 | created_at | timestamp with time zone | False |  |  |  |
| auth | mfa_factors | 7 | updated_at | timestamp with time zone | False |  |  |  |
| auth | mfa_factors | 8 | secret | text | True |  |  |  |
| auth | mfa_factors | 9 | phone | text | True |  |  |  |
| auth | mfa_factors | 10 | last_challenged_at | timestamp with time zone | True |  |  |  |
| auth | mfa_factors | 11 | web_authn_credential | jsonb | True |  |  |  |
| auth | mfa_factors | 12 | web_authn_aaguid | uuid | True |  |  |  |
| auth | mfa_factors | 13 | last_webauthn_challenge_data | jsonb | True |  |  |  |
| auth | mfa_recovery_code_sets | 1 | id | uuid | False |  |  |  |
| auth | mfa_recovery_code_sets | 2 | user_id | uuid | False |  |  |  |
| auth | mfa_recovery_code_sets | 3 | mfa_factor_id | uuid | False |  |  |  |
| auth | mfa_recovery_code_sets | 4 | failed_verification_count | integer | False | 0 |  |  |
| auth | mfa_recovery_code_sets | 5 | verification_locked_until | timestamp with time zone | True |  |  |  |
| auth | mfa_recovery_code_sets | 6 | created_at | timestamp with time zone | False | now() |  |  |
| auth | mfa_recovery_code_sets | 7 | updated_at | timestamp with time zone | False | now() |  |  |
| auth | mfa_recovery_codes | 1 | id | uuid | False |  |  |  |
| auth | mfa_recovery_codes | 2 | mfa_recovery_code_set_id | uuid | False |  |  |  |
| auth | mfa_recovery_codes | 3 | code_hash | text | False |  |  |  |
| auth | mfa_recovery_codes | 4 | consumed_at | timestamp with time zone | True |  |  |  |
| auth | mfa_recovery_codes | 5 | created_at | timestamp with time zone | False | now() |  |  |
| auth | oauth_authorizations | 1 | id | uuid | False |  |  |  |
| auth | oauth_authorizations | 2 | authorization_id | text | False |  |  |  |
| auth | oauth_authorizations | 3 | client_id | uuid | False |  |  |  |
| auth | oauth_authorizations | 4 | user_id | uuid | True |  |  |  |
| auth | oauth_authorizations | 5 | redirect_uri | text | False |  |  |  |
| auth | oauth_authorizations | 6 | scope | text | False |  |  |  |
| auth | oauth_authorizations | 7 | state | text | True |  |  |  |
| auth | oauth_authorizations | 8 | resource | text | True |  |  |  |
| auth | oauth_authorizations | 9 | code_challenge | text | True |  |  |  |
| auth | oauth_authorizations | 10 | code_challenge_method | auth.code_challenge_method | True |  |  |  |
| auth | oauth_authorizations | 11 | response_type | auth.oauth_response_type | False | 'code'::auth.oauth_response_type |  |  |
| auth | oauth_authorizations | 12 | status | auth.oauth_authorization_status | False | 'pending'::auth.oauth_authorization_status |  |  |
| auth | oauth_authorizations | 13 | authorization_code | text | True |  |  |  |
| auth | oauth_authorizations | 14 | created_at | timestamp with time zone | False | now() |  |  |
| auth | oauth_authorizations | 15 | expires_at | timestamp with time zone | False | (now() + '00:03:00'::interval) |  |  |
| auth | oauth_authorizations | 16 | approved_at | timestamp with time zone | True |  |  |  |
| auth | oauth_authorizations | 17 | nonce | text | True |  |  |  |
| auth | oauth_client_states | 1 | id | uuid | False |  |  |  |
| auth | oauth_client_states | 2 | provider_type | text | False |  |  |  |
| auth | oauth_client_states | 3 | code_verifier | text | True |  |  |  |
| auth | oauth_client_states | 4 | created_at | timestamp with time zone | False |  |  |  |
| auth | oauth_clients | 1 | id | uuid | False |  |  |  |
| auth | oauth_clients | 3 | client_secret_hash | text | True |  |  |  |
| auth | oauth_clients | 4 | registration_type | auth.oauth_registration_type | False |  |  |  |
| auth | oauth_clients | 5 | redirect_uris | text | False |  |  |  |
| auth | oauth_clients | 6 | grant_types | text | False |  |  |  |
| auth | oauth_clients | 7 | client_name | text | True |  |  |  |
| auth | oauth_clients | 8 | client_uri | text | True |  |  |  |
| auth | oauth_clients | 9 | logo_uri | text | True |  |  |  |
| auth | oauth_clients | 10 | created_at | timestamp with time zone | False | now() |  |  |
| auth | oauth_clients | 11 | updated_at | timestamp with time zone | False | now() |  |  |
| auth | oauth_clients | 12 | deleted_at | timestamp with time zone | True |  |  |  |
| auth | oauth_clients | 13 | client_type | auth.oauth_client_type | False | 'confidential'::auth.oauth_client_type |  |  |
| auth | oauth_clients | 14 | token_endpoint_auth_method | text | False |  |  |  |
| auth | oauth_consents | 1 | id | uuid | False |  |  |  |
| auth | oauth_consents | 2 | user_id | uuid | False |  |  |  |
| auth | oauth_consents | 3 | client_id | uuid | False |  |  |  |
| auth | oauth_consents | 4 | scopes | text | False |  |  |  |
| auth | oauth_consents | 5 | granted_at | timestamp with time zone | False | now() |  |  |
| auth | oauth_consents | 6 | revoked_at | timestamp with time zone | True |  |  |  |
| auth | one_time_tokens | 1 | id | uuid | False |  |  |  |
| auth | one_time_tokens | 2 | user_id | uuid | False |  |  |  |
| auth | one_time_tokens | 3 | token_type | auth.one_time_token_type | False |  |  |  |
| auth | one_time_tokens | 4 | token_hash | text | False |  |  |  |
| auth | one_time_tokens | 5 | relates_to | text | False |  |  |  |
| auth | one_time_tokens | 6 | created_at | timestamp without time zone | False | now() |  |  |
| auth | one_time_tokens | 7 | updated_at | timestamp without time zone | False | now() |  |  |
| auth | one_time_tokens | 8 | expires_at | timestamp with time zone | True |  |  |  |
| auth | one_time_tokens | 9 | link_token_hash | text | True |  |  |  |
| auth | refresh_tokens | 1 | instance_id | uuid | True |  |  |  |
| auth | refresh_tokens | 2 | id | bigint | False | nextval('auth.refresh_tokens_id_seq'::regclass) |  |  |
| auth | refresh_tokens | 3 | token | character varying(255) | True |  |  |  |
| auth | refresh_tokens | 4 | user_id | character varying(255) | True |  |  |  |
| auth | refresh_tokens | 5 | revoked | boolean | True |  |  |  |
| auth | refresh_tokens | 6 | created_at | timestamp with time zone | True |  |  |  |
| auth | refresh_tokens | 7 | updated_at | timestamp with time zone | True |  |  |  |
| auth | refresh_tokens | 8 | parent | character varying(255) | True |  |  |  |
| auth | refresh_tokens | 9 | session_id | uuid | True |  |  |  |
| auth | saml_providers | 1 | id | uuid | False |  |  |  |
| auth | saml_providers | 2 | sso_provider_id | uuid | False |  |  |  |
| auth | saml_providers | 3 | entity_id | text | False |  |  |  |
| auth | saml_providers | 4 | metadata_xml | text | False |  |  |  |
| auth | saml_providers | 5 | metadata_url | text | True |  |  |  |
| auth | saml_providers | 6 | attribute_mapping | jsonb | True |  |  |  |
| auth | saml_providers | 7 | created_at | timestamp with time zone | True |  |  |  |
| auth | saml_providers | 8 | updated_at | timestamp with time zone | True |  |  |  |
| auth | saml_providers | 9 | name_id_format | text | True |  |  |  |
| auth | saml_providers | 10 | dedicated_scope | boolean | True |  |  |  |
| auth | saml_relay_states | 1 | id | uuid | False |  |  |  |
| auth | saml_relay_states | 2 | sso_provider_id | uuid | False |  |  |  |
| auth | saml_relay_states | 3 | request_id | text | False |  |  |  |
| auth | saml_relay_states | 4 | for_email | text | True |  |  |  |
| auth | saml_relay_states | 5 | redirect_to | text | True |  |  |  |
| auth | saml_relay_states | 7 | created_at | timestamp with time zone | True |  |  |  |
| auth | saml_relay_states | 8 | updated_at | timestamp with time zone | True |  |  |  |
| auth | saml_relay_states | 9 | flow_state_id | uuid | True |  |  |  |
| auth | schema_migrations | 1 | version | character varying(255) | False |  |  |  |
| auth | scim_tokens | 1 | id | uuid | False |  |  |  |
| auth | scim_tokens | 2 | sso_provider_id | uuid | False |  |  |  |
| auth | scim_tokens | 3 | token_hash | text | False |  |  |  |
| auth | scim_tokens | 4 | prefix | text | False |  |  |  |
| auth | scim_tokens | 5 | created_at | timestamp with time zone | False | now() |  |  |
| auth | scim_tokens | 6 | expires_at | timestamp with time zone | True |  |  |  |
| auth | scim_tokens | 7 | revoked_at | timestamp with time zone | True |  |  |  |
| auth | scim_tokens | 8 | last_used_at | timestamp with time zone | True |  |  |  |
| auth | scim_users | 1 | id | uuid | False |  |  |  |
| auth | scim_users | 2 | sso_provider_id | uuid | False |  |  |  |
| auth | scim_users | 3 | user_id | uuid | True |  |  |  |
| auth | scim_users | 4 | resource | jsonb | False |  |  |  |
| auth | scim_users | 5 | user_name | text | False | lower((resource ->> 'userName'::text)) |  | s |
| auth | scim_users | 6 | external_id | text | True | (resource ->> 'externalId'::text) |  | s |
| auth | scim_users | 7 | active | boolean | False | COALESCE(((resource ->> 'active'::text))::boolean, true) |  | s |
| auth | scim_users | 8 | created_at | timestamp with time zone | False | now() |  |  |
| auth | scim_users | 9 | updated_at | timestamp with time zone | False | now() |  |  |
| auth | scim_users | 10 | deleted_at | timestamp with time zone | True |  |  |  |
| auth | sessions | 1 | id | uuid | False |  |  |  |
| auth | sessions | 2 | user_id | uuid | False |  |  |  |
| auth | sessions | 3 | created_at | timestamp with time zone | True |  |  |  |
| auth | sessions | 4 | updated_at | timestamp with time zone | True |  |  |  |
| auth | sessions | 5 | factor_id | uuid | True |  |  |  |
| auth | sessions | 6 | aal | auth.aal_level | True |  |  |  |
| auth | sessions | 7 | not_after | timestamp with time zone | True |  |  |  |
| auth | sessions | 8 | refreshed_at | timestamp without time zone | True |  |  |  |
| auth | sessions | 9 | user_agent | text | True |  |  |  |
| auth | sessions | 10 | ip | inet | True |  |  |  |
| auth | sessions | 11 | tag | text | True |  |  |  |
| auth | sessions | 12 | oauth_client_id | uuid | True |  |  |  |
| auth | sessions | 13 | refresh_token_hmac_key | text | True |  |  |  |
| auth | sessions | 14 | refresh_token_counter | bigint | True |  |  |  |
| auth | sessions | 15 | scopes | text | True |  |  |  |
| auth | sso_domains | 1 | id | uuid | False |  |  |  |
| auth | sso_domains | 2 | sso_provider_id | uuid | False |  |  |  |
| auth | sso_domains | 3 | domain | text | False |  |  |  |
| auth | sso_domains | 4 | created_at | timestamp with time zone | True |  |  |  |
| auth | sso_domains | 5 | updated_at | timestamp with time zone | True |  |  |  |
| auth | sso_providers | 1 | id | uuid | False |  |  |  |
| auth | sso_providers | 2 | resource_id | text | True |  |  |  |
| auth | sso_providers | 3 | created_at | timestamp with time zone | True |  |  |  |
| auth | sso_providers | 4 | updated_at | timestamp with time zone | True |  |  |  |
| auth | sso_providers | 5 | disabled | boolean | True |  |  |  |
| auth | users | 1 | instance_id | uuid | True |  |  |  |
| auth | users | 2 | id | uuid | False |  |  |  |
| auth | users | 3 | aud | character varying(255) | True |  |  |  |
| auth | users | 4 | role | character varying(255) | True |  |  |  |
| auth | users | 5 | email | character varying(255) | True |  |  |  |
| auth | users | 6 | encrypted_password | character varying(255) | True |  |  |  |
| auth | users | 7 | email_confirmed_at | timestamp with time zone | True |  |  |  |
| auth | users | 8 | invited_at | timestamp with time zone | True |  |  |  |
| auth | users | 9 | confirmation_token | character varying(255) | True |  |  |  |
| auth | users | 10 | confirmation_sent_at | timestamp with time zone | True |  |  |  |
| auth | users | 11 | recovery_token | character varying(255) | True |  |  |  |
| auth | users | 12 | recovery_sent_at | timestamp with time zone | True |  |  |  |
| auth | users | 13 | email_change_token_new | character varying(255) | True |  |  |  |
| auth | users | 14 | email_change | character varying(255) | True |  |  |  |
| auth | users | 15 | email_change_sent_at | timestamp with time zone | True |  |  |  |
| auth | users | 16 | last_sign_in_at | timestamp with time zone | True |  |  |  |
| auth | users | 17 | raw_app_meta_data | jsonb | True |  |  |  |
| auth | users | 18 | raw_user_meta_data | jsonb | True |  |  |  |
| auth | users | 19 | is_super_admin | boolean | True |  |  |  |
| auth | users | 20 | created_at | timestamp with time zone | True |  |  |  |
| auth | users | 21 | updated_at | timestamp with time zone | True |  |  |  |
| auth | users | 22 | phone | text | True | NULL::character varying |  |  |
| auth | users | 23 | phone_confirmed_at | timestamp with time zone | True |  |  |  |
| auth | users | 24 | phone_change | text | True | ''::character varying |  |  |
| auth | users | 25 | phone_change_token | character varying(255) | True | ''::character varying |  |  |
| auth | users | 26 | phone_change_sent_at | timestamp with time zone | True |  |  |  |
| auth | users | 27 | confirmed_at | timestamp with time zone | True | LEAST(email_confirmed_at, phone_confirmed_at) |  | s |
| auth | users | 28 | email_change_token_current | character varying(255) | True | ''::character varying |  |  |
| auth | users | 29 | email_change_confirm_status | smallint | True | 0 |  |  |
| auth | users | 30 | banned_until | timestamp with time zone | True |  |  |  |
| auth | users | 31 | reauthentication_token | character varying(255) | True | ''::character varying |  |  |
| auth | users | 32 | reauthentication_sent_at | timestamp with time zone | True |  |  |  |
| auth | users | 33 | is_sso_user | boolean | False | false |  |  |
| auth | users | 34 | deleted_at | timestamp with time zone | True |  |  |  |
| auth | users | 35 | is_anonymous | boolean | False | false |  |  |
| auth | webauthn_challenges | 1 | id | uuid | False | gen_random_uuid() |  |  |
| auth | webauthn_challenges | 2 | user_id | uuid | True |  |  |  |
| auth | webauthn_challenges | 3 | challenge_type | text | False |  |  |  |
| auth | webauthn_challenges | 4 | session_data | jsonb | False |  |  |  |
| auth | webauthn_challenges | 5 | created_at | timestamp with time zone | False | now() |  |  |
| auth | webauthn_challenges | 6 | expires_at | timestamp with time zone | False |  |  |  |
| auth | webauthn_credentials | 1 | id | uuid | False | gen_random_uuid() |  |  |
| auth | webauthn_credentials | 2 | user_id | uuid | False |  |  |  |
| auth | webauthn_credentials | 3 | credential_id | bytea | False |  |  |  |
| auth | webauthn_credentials | 4 | public_key | bytea | False |  |  |  |
| auth | webauthn_credentials | 5 | attestation_type | text | False | ''::text |  |  |
| auth | webauthn_credentials | 6 | aaguid | uuid | True |  |  |  |
| auth | webauthn_credentials | 7 | sign_count | bigint | False | 0 |  |  |
| auth | webauthn_credentials | 8 | transports | jsonb | False | '[]'::jsonb |  |  |
| auth | webauthn_credentials | 9 | backup_eligible | boolean | False | false |  |  |
| auth | webauthn_credentials | 10 | backed_up | boolean | False | false |  |  |
| auth | webauthn_credentials | 11 | friendly_name | text | False | ''::text |  |  |
| auth | webauthn_credentials | 12 | created_at | timestamp with time zone | False | now() |  |  |
| auth | webauthn_credentials | 13 | updated_at | timestamp with time zone | False | now() |  |  |
| auth | webauthn_credentials | 14 | last_used_at | timestamp with time zone | True |  |  |  |
| extensions | pg_stat_statements | 1 | userid | oid | True |  |  |  |
| extensions | pg_stat_statements | 2 | dbid | oid | True |  |  |  |
| extensions | pg_stat_statements | 3 | toplevel | boolean | True |  |  |  |
| extensions | pg_stat_statements | 4 | queryid | bigint | True |  |  |  |
| extensions | pg_stat_statements | 5 | query | text | True |  |  |  |
| extensions | pg_stat_statements | 6 | plans | bigint | True |  |  |  |
| extensions | pg_stat_statements | 7 | total_plan_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 8 | min_plan_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 9 | max_plan_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 10 | mean_plan_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 11 | stddev_plan_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 12 | calls | bigint | True |  |  |  |
| extensions | pg_stat_statements | 13 | total_exec_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 14 | min_exec_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 15 | max_exec_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 16 | mean_exec_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 17 | stddev_exec_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 18 | rows | bigint | True |  |  |  |
| extensions | pg_stat_statements | 19 | shared_blks_hit | bigint | True |  |  |  |
| extensions | pg_stat_statements | 20 | shared_blks_read | bigint | True |  |  |  |
| extensions | pg_stat_statements | 21 | shared_blks_dirtied | bigint | True |  |  |  |
| extensions | pg_stat_statements | 22 | shared_blks_written | bigint | True |  |  |  |
| extensions | pg_stat_statements | 23 | local_blks_hit | bigint | True |  |  |  |
| extensions | pg_stat_statements | 24 | local_blks_read | bigint | True |  |  |  |
| extensions | pg_stat_statements | 25 | local_blks_dirtied | bigint | True |  |  |  |
| extensions | pg_stat_statements | 26 | local_blks_written | bigint | True |  |  |  |
| extensions | pg_stat_statements | 27 | temp_blks_read | bigint | True |  |  |  |
| extensions | pg_stat_statements | 28 | temp_blks_written | bigint | True |  |  |  |
| extensions | pg_stat_statements | 29 | shared_blk_read_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 30 | shared_blk_write_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 31 | local_blk_read_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 32 | local_blk_write_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 33 | temp_blk_read_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 34 | temp_blk_write_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 35 | wal_records | bigint | True |  |  |  |
| extensions | pg_stat_statements | 36 | wal_fpi | bigint | True |  |  |  |
| extensions | pg_stat_statements | 37 | wal_bytes | numeric | True |  |  |  |
| extensions | pg_stat_statements | 38 | jit_functions | bigint | True |  |  |  |
| extensions | pg_stat_statements | 39 | jit_generation_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 40 | jit_inlining_count | bigint | True |  |  |  |
| extensions | pg_stat_statements | 41 | jit_inlining_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 42 | jit_optimization_count | bigint | True |  |  |  |
| extensions | pg_stat_statements | 43 | jit_optimization_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 44 | jit_emission_count | bigint | True |  |  |  |
| extensions | pg_stat_statements | 45 | jit_emission_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 46 | jit_deform_count | bigint | True |  |  |  |
| extensions | pg_stat_statements | 47 | jit_deform_time | double precision | True |  |  |  |
| extensions | pg_stat_statements | 48 | stats_since | timestamp with time zone | True |  |  |  |
| extensions | pg_stat_statements | 49 | minmax_stats_since | timestamp with time zone | True |  |  |  |
| extensions | pg_stat_statements_info | 1 | dealloc | bigint | True |  |  |  |
| extensions | pg_stat_statements_info | 2 | stats_reset | timestamp with time zone | True |  |  |  |
| public | migrations | 1 | id | integer | False | nextval('migrations_id_seq'::regclass) |  |  |
| public | migrations | 2 | timestamp | bigint | False |  |  |  |
| public | migrations | 3 | name | character varying | False |  |  |  |
| realtime | messages | 1 | topic | text | False |  |  |  |
| realtime | messages | 2 | extension | text | False |  |  |  |
| realtime | messages | 3 | payload | jsonb | True |  |  |  |
| realtime | messages | 4 | event | text | True |  |  |  |
| realtime | messages | 5 | private | boolean | True | false |  |  |
| realtime | messages | 6 | updated_at | timestamp without time zone | False | timezone('utc'::text, clock_timestamp()) |  |  |
| realtime | messages | 7 | inserted_at | timestamp without time zone | False | timezone('utc'::text, clock_timestamp()) |  |  |
| realtime | messages | 8 | id | uuid | False | gen_random_uuid() |  |  |
| realtime | messages | 9 | binary_payload | bytea | True |  |  |  |
| realtime | messages | 10 | skip_broadcast | boolean | False | false |  |  |
| realtime | messages | 11 | expires_at | timestamp without time zone | True |  |  |  |
| realtime | schema_migrations | 1 | version | bigint | False |  |  |  |
| realtime | schema_migrations | 2 | inserted_at | timestamp(0) without time zone | True | now() |  |  |
| realtime | subscription | 1 | id | bigint | False |  | a |  |
| realtime | subscription | 2 | subscription_id | uuid | False |  |  |  |
| realtime | subscription | 3 | entity | regclass | False |  |  |  |
| realtime | subscription | 4 | filters | realtime.user_defined_filter[] | False | '{}'::realtime.user_defined_filter[] |  |  |
| realtime | subscription | 5 | claims | jsonb | False |  |  |  |
| realtime | subscription | 6 | claims_role | regrole | False | realtime.to_regrole((claims ->> 'role'::text)) |  | s |
| realtime | subscription | 7 | created_at | timestamp without time zone | False | timezone('utc'::text, now()) |  |  |
| realtime | subscription | 8 | action_filter | text | True | '*'::text |  |  |
| realtime | subscription | 9 | selected_columns | text[] | True |  |  |  |
| storage | bucket_lifecycle_states | 1 | bucket_id | text | False |  |  |  |
| storage | bucket_lifecycle_states | 2 | generation | uuid | True |  |  |  |
| storage | bucket_lifecycle_states | 3 | next_run_at | timestamp with time zone | True |  |  |  |
| storage | bucket_lifecycle_states | 4 | claim_id | uuid | True |  |  |  |
| storage | bucket_lifecycle_states | 5 | claim_until | timestamp with time zone | True |  |  |  |
| storage | bucket_lifecycle_states | 6 | continuation | jsonb | True |  |  |  |
| storage | bucket_lifecycle_states | 7 | last_started_at | timestamp with time zone | True |  |  |  |
| storage | bucket_lifecycle_states | 8 | last_completed_at | timestamp with time zone | True |  |  |  |
| storage | bucket_lifecycle_states | 9 | last_success_at | timestamp with time zone | True |  |  |  |
| storage | bucket_lifecycle_states | 10 | last_result | jsonb | True |  |  |  |
| storage | bucket_lifecycle_states | 11 | failure_count | integer | False | 0 |  |  |
| storage | bucket_lifecycle_states | 12 | last_error | jsonb | True |  |  |  |
| storage | bucket_lifecycle_states | 13 | updated_at | timestamp with time zone | False | now() |  |  |
| storage | buckets | 1 | id | text | False |  |  |  |
| storage | buckets | 2 | name | text | False |  |  |  |
| storage | buckets | 3 | owner | uuid | True |  |  |  |
| storage | buckets | 4 | created_at | timestamp with time zone | True | now() |  |  |
| storage | buckets | 5 | updated_at | timestamp with time zone | True | now() |  |  |
| storage | buckets | 6 | public | boolean | True | false |  |  |
| storage | buckets | 7 | avif_autodetection | boolean | True | false |  |  |
| storage | buckets | 8 | file_size_limit | bigint | True |  |  |  |
| storage | buckets | 9 | allowed_mime_types | text[] | True |  |  |  |
| storage | buckets | 10 | owner_id | text | True |  |  |  |
| storage | buckets | 11 | type | storage.buckettype | False | 'STANDARD'::storage.buckettype |  |  |
| storage | buckets | 12 | versioning_status | text | False | 'DISABLED'::text |  |  |
| storage | buckets | 13 | lifecycle_configuration | jsonb | True |  |  |  |
| storage | buckets | 14 | lifecycle_configuration_generation | uuid | True |  |  |  |
| storage | buckets_analytics | 1 | name | text | False |  |  |  |
| storage | buckets_analytics | 2 | type | storage.buckettype | False | 'ANALYTICS'::storage.buckettype |  |  |
| storage | buckets_analytics | 3 | format | text | False | 'ICEBERG'::text |  |  |
| storage | buckets_analytics | 4 | created_at | timestamp with time zone | False | now() |  |  |
| storage | buckets_analytics | 5 | updated_at | timestamp with time zone | False | now() |  |  |
| storage | buckets_analytics | 6 | id | uuid | False | gen_random_uuid() |  |  |
| storage | buckets_analytics | 7 | deleted_at | timestamp with time zone | True |  |  |  |
| storage | buckets_vectors | 1 | id | text | False |  |  |  |
| storage | buckets_vectors | 2 | type | storage.buckettype | False | 'VECTOR'::storage.buckettype |  |  |
| storage | buckets_vectors | 3 | created_at | timestamp with time zone | False | now() |  |  |
| storage | buckets_vectors | 4 | updated_at | timestamp with time zone | False | now() |  |  |
| storage | lifecycle_abandoned_artifacts | 1 | bucket_id | text | False |  |  |  |
| storage | lifecycle_abandoned_artifacts | 2 | key | text | False |  |  |  |
| storage | lifecycle_abandoned_artifacts | 3 | name | text | False |  |  |  |
| storage | lifecycle_abandoned_artifacts | 4 | version | text | True |  |  |  |
| storage | lifecycle_abandoned_artifacts | 5 | attempted_at | timestamp with time zone | False | now() |  |  |
| storage | migrations | 1 | id | integer | False |  |  |  |
| storage | migrations | 2 | name | character varying(100) | False |  |  |  |
| storage | migrations | 3 | hash | character varying(40) | False |  |  |  |
| storage | migrations | 4 | executed_at | timestamp without time zone | True | CURRENT_TIMESTAMP |  |  |
| storage | objects | 1 | id | uuid | False | gen_random_uuid() |  |  |
| storage | objects | 2 | bucket_id | text | True |  |  |  |
| storage | objects | 3 | name | text | True |  |  |  |
| storage | objects | 4 | owner | uuid | True |  |  |  |
| storage | objects | 5 | created_at | timestamp with time zone | True | now() |  |  |
| storage | objects | 6 | updated_at | timestamp with time zone | True | now() |  |  |
| storage | objects | 7 | last_accessed_at | timestamp with time zone | True | now() |  |  |
| storage | objects | 8 | metadata | jsonb | True |  |  |  |
| storage | objects | 9 | path_tokens | text[] | True | string_to_array(name, '/'::text) |  | s |
| storage | objects | 10 | version | text | True |  |  |  |
| storage | objects | 11 | owner_id | text | True |  |  |  |
| storage | objects | 12 | user_metadata | jsonb | True |  |  |  |
| storage | objects | 13 | archived_at | timestamp with time zone | True |  |  |  |
| storage | objects | 14 | is_delete_marker | boolean | False | false |  |  |
| storage | objects | 15 | is_versioned | boolean | False | false |  |  |
| storage | s3_multipart_uploads | 1 | id | text | False |  |  |  |
| storage | s3_multipart_uploads | 2 | in_progress_size | bigint | False | 0 |  |  |
| storage | s3_multipart_uploads | 3 | upload_signature | text | False |  |  |  |
| storage | s3_multipart_uploads | 4 | bucket_id | text | False |  |  |  |
| storage | s3_multipart_uploads | 5 | key | text | False |  |  |  |
| storage | s3_multipart_uploads | 6 | version | text | False |  |  |  |
| storage | s3_multipart_uploads | 7 | owner_id | text | True |  |  |  |
| storage | s3_multipart_uploads | 8 | created_at | timestamp with time zone | False | now() |  |  |
| storage | s3_multipart_uploads | 9 | user_metadata | jsonb | True |  |  |  |
| storage | s3_multipart_uploads | 10 | metadata | jsonb | True |  |  |  |
| storage | s3_multipart_uploads_parts | 1 | id | uuid | False | gen_random_uuid() |  |  |
| storage | s3_multipart_uploads_parts | 2 | upload_id | text | False |  |  |  |
| storage | s3_multipart_uploads_parts | 3 | size | bigint | False | 0 |  |  |
| storage | s3_multipart_uploads_parts | 4 | part_number | integer | False |  |  |  |
| storage | s3_multipart_uploads_parts | 5 | bucket_id | text | False |  |  |  |
| storage | s3_multipart_uploads_parts | 6 | key | text | False |  |  |  |
| storage | s3_multipart_uploads_parts | 7 | etag | text | False |  |  |  |
| storage | s3_multipart_uploads_parts | 8 | owner_id | text | True |  |  |  |
| storage | s3_multipart_uploads_parts | 9 | version | text | False |  |  |  |
| storage | s3_multipart_uploads_parts | 10 | created_at | timestamp with time zone | False | now() |  |  |
| storage | vector_indexes | 1 | id | text | False | gen_random_uuid() |  |  |
| storage | vector_indexes | 2 | name | text | False |  |  |  |
| storage | vector_indexes | 3 | bucket_id | text | False |  |  |  |
| storage | vector_indexes | 4 | data_type | text | False |  |  |  |
| storage | vector_indexes | 5 | dimension | integer | False |  |  |  |
| storage | vector_indexes | 6 | distance_metric | text | False |  |  |  |
| storage | vector_indexes | 7 | metadata_configuration | jsonb | True |  |  |  |
| storage | vector_indexes | 8 | created_at | timestamp with time zone | False | now() |  |  |
| storage | vector_indexes | 9 | updated_at | timestamp with time zone | False | now() |  |  |
| vault | decrypted_secrets | 1 | id | uuid | True |  |  |  |
| vault | decrypted_secrets | 2 | name | text | True |  |  |  |
| vault | decrypted_secrets | 3 | description | text | True |  |  |  |
| vault | decrypted_secrets | 4 | secret | text | True |  |  |  |
| vault | decrypted_secrets | 5 | decrypted_secret | text | True |  |  |  |
| vault | decrypted_secrets | 6 | key_id | uuid | True |  |  |  |
| vault | decrypted_secrets | 7 | nonce | bytea | True |  |  |  |
| vault | decrypted_secrets | 8 | created_at | timestamp with time zone | True |  |  |  |
| vault | decrypted_secrets | 9 | updated_at | timestamp with time zone | True |  |  |  |
| vault | secrets | 1 | id | uuid | False | gen_random_uuid() |  |  |
| vault | secrets | 2 | name | text | True |  |  |  |
| vault | secrets | 3 | description | text | False | ''::text |  |  |
| vault | secrets | 4 | secret | text | False |  |  |  |
| vault | secrets | 5 | key_id | uuid | True |  |  |  |
| vault | secrets | 6 | nonce | bytea | True | vault._crypto_aead_det_noncegen() |  |  |
| vault | secrets | 7 | created_at | timestamp with time zone | False | CURRENT_TIMESTAMP |  |  |
| vault | secrets | 8 | updated_at | timestamp with time zone | False | CURRENT_TIMESTAMP |  |  |

### Toutes les contraintes

| Schéma | Relation | Contrainte | Type | Définition | Validée | Déférable |
|---|---|---|---|---|---:|---:|
| auth | audit_log_entries | audit_log_entries_pkey | p | PRIMARY KEY (id) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_authorization_url_https | c | CHECK (authorization_url IS NULL OR authorization_url ~~ 'https://%'::text) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_authorization_url_length | c | CHECK (authorization_url IS NULL OR char_length(authorization_url) <= 2048) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_client_id_length | c | CHECK (char_length(client_id) >= 1 AND char_length(client_id) <= 512) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_discovery_url_length | c | CHECK (discovery_url IS NULL OR char_length(discovery_url) <= 2048) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_identifier_format | c | CHECK (identifier ~ '^[a-z0-9][a-z0-9:-]{0,48}[a-z0-9]$'::text) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_issuer_length | c | CHECK (issuer IS NULL OR char_length(issuer) >= 1 AND char_length(issuer) <= 2048) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_jwks_uri_https | c | CHECK (jwks_uri IS NULL OR jwks_uri ~~ 'https://%'::text) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_jwks_uri_length | c | CHECK (jwks_uri IS NULL OR char_length(jwks_uri) <= 2048) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_name_length | c | CHECK (char_length(name) >= 1 AND char_length(name) <= 100) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_oauth2_requires_endpoints | c | CHECK (provider_type <> 'oauth2'::text OR authorization_url IS NOT NULL AND token_url IS NOT NULL AND userinfo_url IS NOT NULL) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_oidc_discovery_url_https | c | CHECK (provider_type <> 'oidc'::text OR discovery_url IS NULL OR discovery_url ~~ 'https://%'::text) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_oidc_issuer_https | c | CHECK (provider_type <> 'oidc'::text OR issuer IS NULL OR issuer ~~ 'https://%'::text) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_oidc_requires_issuer | c | CHECK (provider_type <> 'oidc'::text OR issuer IS NOT NULL) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_provider_type_check | c | CHECK (provider_type = ANY (ARRAY['oauth2'::text, 'oidc'::text])) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_token_url_https | c | CHECK (token_url IS NULL OR token_url ~~ 'https://%'::text) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_token_url_length | c | CHECK (token_url IS NULL OR char_length(token_url) <= 2048) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_userinfo_url_https | c | CHECK (userinfo_url IS NULL OR userinfo_url ~~ 'https://%'::text) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_userinfo_url_length | c | CHECK (userinfo_url IS NULL OR char_length(userinfo_url) <= 2048) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_pkey | p | PRIMARY KEY (id) | True | False |
| auth | custom_oauth_providers | custom_oauth_providers_identifier_key | u | UNIQUE (identifier) | True | False |
| auth | flow_state | flow_state_pkey | p | PRIMARY KEY (id) | True | False |
| auth | identities | identities_user_id_fkey | f | FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE | True | False |
| auth | identities | identities_pkey | p | PRIMARY KEY (id) | True | False |
| auth | identities | identities_provider_id_provider_unique | u | UNIQUE (provider_id, provider) | True | False |
| auth | instances | instances_pkey | p | PRIMARY KEY (id) | True | False |
| auth | mfa_amr_claims | mfa_amr_claims_session_id_fkey | f | FOREIGN KEY (session_id) REFERENCES auth.sessions(id) ON DELETE CASCADE | True | False |
| auth | mfa_amr_claims | amr_id_pk | p | PRIMARY KEY (id) | True | False |
| auth | mfa_amr_claims | mfa_amr_claims_session_id_authentication_method_pkey | u | UNIQUE (session_id, authentication_method) | True | False |
| auth | mfa_challenges | mfa_challenges_auth_factor_id_fkey | f | FOREIGN KEY (factor_id) REFERENCES auth.mfa_factors(id) ON DELETE CASCADE | True | False |
| auth | mfa_challenges | mfa_challenges_pkey | p | PRIMARY KEY (id) | True | False |
| auth | mfa_factors | mfa_factors_user_id_fkey | f | FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE | True | False |
| auth | mfa_factors | mfa_factors_pkey | p | PRIMARY KEY (id) | True | False |
| auth | mfa_factors | mfa_factors_last_challenged_at_key | u | UNIQUE (last_challenged_at) | True | False |
| auth | mfa_recovery_code_sets | mfa_recovery_code_sets_failed_verification_count_check | c | CHECK (failed_verification_count >= 0) | True | False |
| auth | mfa_recovery_code_sets | mfa_recovery_code_sets_mfa_factor_id_fkey | f | FOREIGN KEY (mfa_factor_id) REFERENCES auth.mfa_factors(id) ON DELETE CASCADE | True | False |
| auth | mfa_recovery_code_sets | mfa_recovery_code_sets_user_id_fkey | f | FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE | True | False |
| auth | mfa_recovery_code_sets | mfa_recovery_code_sets_pkey | p | PRIMARY KEY (id) | True | False |
| auth | mfa_recovery_code_sets | mfa_recovery_code_sets_mfa_factor_id_key | u | UNIQUE (mfa_factor_id) | True | False |
| auth | mfa_recovery_code_sets | mfa_recovery_code_sets_user_id_key | u | UNIQUE (user_id) | True | False |
| auth | mfa_recovery_codes | mfa_recovery_codes_mfa_recovery_code_set_id_fkey | f | FOREIGN KEY (mfa_recovery_code_set_id) REFERENCES auth.mfa_recovery_code_sets(id) ON DELETE CASCADE | True | False |
| auth | mfa_recovery_codes | mfa_recovery_codes_pkey | p | PRIMARY KEY (id) | True | False |
| auth | oauth_authorizations | oauth_authorizations_authorization_code_length | c | CHECK (char_length(authorization_code) <= 255) | True | False |
| auth | oauth_authorizations | oauth_authorizations_code_challenge_length | c | CHECK (char_length(code_challenge) <= 128) | True | False |
| auth | oauth_authorizations | oauth_authorizations_expires_at_future | c | CHECK (expires_at > created_at) | True | False |
| auth | oauth_authorizations | oauth_authorizations_nonce_length | c | CHECK (char_length(nonce) <= 255) | True | False |
| auth | oauth_authorizations | oauth_authorizations_redirect_uri_length | c | CHECK (char_length(redirect_uri) <= 2048) | True | False |
| auth | oauth_authorizations | oauth_authorizations_resource_length | c | CHECK (char_length(resource) <= 2048) | True | False |
| auth | oauth_authorizations | oauth_authorizations_scope_length | c | CHECK (char_length(scope) <= 4096) | True | False |
| auth | oauth_authorizations | oauth_authorizations_state_length | c | CHECK (char_length(state) <= 4096) | True | False |
| auth | oauth_authorizations | oauth_authorizations_client_id_fkey | f | FOREIGN KEY (client_id) REFERENCES auth.oauth_clients(id) ON DELETE CASCADE | True | False |
| auth | oauth_authorizations | oauth_authorizations_user_id_fkey | f | FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE | True | False |
| auth | oauth_authorizations | oauth_authorizations_pkey | p | PRIMARY KEY (id) | True | False |
| auth | oauth_authorizations | oauth_authorizations_authorization_code_key | u | UNIQUE (authorization_code) | True | False |
| auth | oauth_authorizations | oauth_authorizations_authorization_id_key | u | UNIQUE (authorization_id) | True | False |
| auth | oauth_client_states | oauth_client_states_pkey | p | PRIMARY KEY (id) | True | False |
| auth | oauth_clients | oauth_clients_client_name_length | c | CHECK (char_length(client_name) <= 1024) | True | False |
| auth | oauth_clients | oauth_clients_client_uri_length | c | CHECK (char_length(client_uri) <= 2048) | True | False |
| auth | oauth_clients | oauth_clients_logo_uri_length | c | CHECK (char_length(logo_uri) <= 2048) | True | False |
| auth | oauth_clients | oauth_clients_token_endpoint_auth_method_check | c | CHECK (token_endpoint_auth_method = ANY (ARRAY['client_secret_basic'::text, 'client_secret_post'::text, 'none'::text])) | True | False |
| auth | oauth_clients | oauth_clients_pkey | p | PRIMARY KEY (id) | True | False |
| auth | oauth_consents | oauth_consents_revoked_after_granted | c | CHECK (revoked_at IS NULL OR revoked_at >= granted_at) | True | False |
| auth | oauth_consents | oauth_consents_scopes_length | c | CHECK (char_length(scopes) <= 2048) | True | False |
| auth | oauth_consents | oauth_consents_scopes_not_empty | c | CHECK (char_length(TRIM(BOTH FROM scopes)) > 0) | True | False |
| auth | oauth_consents | oauth_consents_client_id_fkey | f | FOREIGN KEY (client_id) REFERENCES auth.oauth_clients(id) ON DELETE CASCADE | True | False |
| auth | oauth_consents | oauth_consents_user_id_fkey | f | FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE | True | False |
| auth | oauth_consents | oauth_consents_pkey | p | PRIMARY KEY (id) | True | False |
| auth | oauth_consents | oauth_consents_user_client_unique | u | UNIQUE (user_id, client_id) | True | False |
| auth | one_time_tokens | one_time_tokens_token_hash_check | c | CHECK (char_length(token_hash) > 0) | True | False |
| auth | one_time_tokens | one_time_tokens_user_id_fkey | f | FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE | True | False |
| auth | one_time_tokens | one_time_tokens_pkey | p | PRIMARY KEY (id) | True | False |
| auth | refresh_tokens | refresh_tokens_session_id_fkey | f | FOREIGN KEY (session_id) REFERENCES auth.sessions(id) ON DELETE CASCADE | True | False |
| auth | refresh_tokens | refresh_tokens_pkey | p | PRIMARY KEY (id) | True | False |
| auth | refresh_tokens | refresh_tokens_token_unique | u | UNIQUE (token) | True | False |
| auth | saml_providers | entity_id not empty | c | CHECK (char_length(entity_id) > 0) | True | False |
| auth | saml_providers | metadata_url not empty | c | CHECK (metadata_url = NULL::text OR char_length(metadata_url) > 0) | True | False |
| auth | saml_providers | metadata_xml not empty | c | CHECK (char_length(metadata_xml) > 0) | True | False |
| auth | saml_providers | saml_providers_sso_provider_id_fkey | f | FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE | True | False |
| auth | saml_providers | saml_providers_pkey | p | PRIMARY KEY (id) | True | False |
| auth | saml_providers | saml_providers_entity_id_key | u | UNIQUE (entity_id) | True | False |
| auth | saml_relay_states | request_id not empty | c | CHECK (char_length(request_id) > 0) | True | False |
| auth | saml_relay_states | saml_relay_states_flow_state_id_fkey | f | FOREIGN KEY (flow_state_id) REFERENCES auth.flow_state(id) ON DELETE CASCADE | True | False |
| auth | saml_relay_states | saml_relay_states_sso_provider_id_fkey | f | FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE | True | False |
| auth | saml_relay_states | saml_relay_states_pkey | p | PRIMARY KEY (id) | True | False |
| auth | schema_migrations | schema_migrations_pkey | p | PRIMARY KEY (version) | True | False |
| auth | scim_tokens | scim_tokens_expires_at_future | c | CHECK (expires_at IS NULL OR expires_at > created_at) | True | False |
| auth | scim_tokens | scim_tokens_revoked_after_created | c | CHECK (revoked_at IS NULL OR revoked_at >= created_at) | True | False |
| auth | scim_tokens | scim_tokens_token_hash_check | c | CHECK (token_hash ~ '^[0-9a-f]{64}$'::text) | True | False |
| auth | scim_tokens | scim_tokens_sso_provider_id_fkey | f | FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE | True | False |
| auth | scim_tokens | scim_tokens_pkey | p | PRIMARY KEY (id) | True | False |
| auth | scim_users | scim_users_sso_provider_id_fkey | f | FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE | True | False |
| auth | scim_users | scim_users_user_id_fkey | f | FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL | True | False |
| auth | scim_users | scim_users_pkey | p | PRIMARY KEY (id) | True | False |
| auth | sessions | sessions_scopes_length | c | CHECK (char_length(scopes) <= 4096) | True | False |
| auth | sessions | sessions_oauth_client_id_fkey | f | FOREIGN KEY (oauth_client_id) REFERENCES auth.oauth_clients(id) ON DELETE CASCADE | True | False |
| auth | sessions | sessions_user_id_fkey | f | FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE | True | False |
| auth | sessions | sessions_pkey | p | PRIMARY KEY (id) | True | False |
| auth | sso_domains | domain not empty | c | CHECK (char_length(domain) > 0) | True | False |
| auth | sso_domains | sso_domains_sso_provider_id_fkey | f | FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE | True | False |
| auth | sso_domains | sso_domains_pkey | p | PRIMARY KEY (id) | True | False |
| auth | sso_providers | resource_id not empty | c | CHECK (resource_id = NULL::text OR char_length(resource_id) > 0) | True | False |
| auth | sso_providers | sso_providers_pkey | p | PRIMARY KEY (id) | True | False |
| auth | users | users_email_change_confirm_status_check | c | CHECK (email_change_confirm_status >= 0 AND email_change_confirm_status <= 2) | True | False |
| auth | users | users_pkey | p | PRIMARY KEY (id) | True | False |
| auth | users | users_phone_key | u | UNIQUE (phone) | True | False |
| auth | webauthn_challenges | webauthn_challenges_challenge_type_check | c | CHECK (challenge_type = ANY (ARRAY['signup'::text, 'registration'::text, 'authentication'::text])) | True | False |
| auth | webauthn_challenges | webauthn_challenges_user_id_fkey | f | FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE | True | False |
| auth | webauthn_challenges | webauthn_challenges_pkey | p | PRIMARY KEY (id) | True | False |
| auth | webauthn_credentials | webauthn_credentials_user_id_fkey | f | FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE | True | False |
| auth | webauthn_credentials | webauthn_credentials_pkey | p | PRIMARY KEY (id) | True | False |
| public | migrations | PK_8c82d7f526340ab734260ea46be | p | PRIMARY KEY (id) | True | False |
| realtime | messages | messages_payload_exclusive | c | CHECK (payload IS NULL OR binary_payload IS NULL) NOT VALID | False | False |
| realtime | messages | messages_pkey | p | PRIMARY KEY (id, inserted_at) | True | False |
| realtime | schema_migrations | schema_migrations_pkey | p | PRIMARY KEY (version) | True | False |
| realtime | subscription | subscription_action_filter_check | c | CHECK (action_filter = ANY (ARRAY['*'::text, 'INSERT'::text, 'UPDATE'::text, 'DELETE'::text])) | True | False |
| realtime | subscription | pk_subscription | p | PRIMARY KEY (id) | True | False |
| storage | bucket_lifecycle_states | bucket_lifecycle_continuation_object_check | c | CHECK (continuation IS NULL OR jsonb_typeof(continuation) = 'object'::text) | True | False |
| storage | bucket_lifecycle_states | bucket_lifecycle_failure_count_check | c | CHECK (failure_count >= 0) | True | False |
| storage | bucket_lifecycle_states | bucket_lifecycle_last_result_object_check | c | CHECK (last_result IS NULL OR jsonb_typeof(last_result) = 'object'::text) | True | False |
| storage | bucket_lifecycle_states | bucket_lifecycle_recovery_due_check | c | CHECK (next_run_at IS NOT NULL OR NOT jsonb_path_exists(COALESCE(continuation, '{}'::jsonb), '$."batch"."inFlight"'::jsonpath)) | True | False |
| storage | bucket_lifecycle_states | bucket_lifecycle_states_bucket_id_fkey | f | FOREIGN KEY (bucket_id) REFERENCES storage.buckets(id) ON DELETE CASCADE | True | False |
| storage | bucket_lifecycle_states | bucket_lifecycle_states_pkey | p | PRIMARY KEY (bucket_id) | True | False |
| storage | buckets | buckets_lifecycle_configuration_pair_check | c | CHECK ((lifecycle_configuration IS NULL) = (lifecycle_configuration_generation IS NULL)) | True | False |
| storage | buckets | buckets_lifecycle_configuration_shape_check | c | CHECK (lifecycle_configuration IS NULL OR jsonb_typeof(lifecycle_configuration) = 'object'::text AND lifecycle_configuration ? 'rules'::text AND CASE     WHEN jsonb_typeof(lifecycle_configuration -> 'rules'::text) = 'array'::text THEN jsonb_array_length(lifecycle_configuration -> 'rules'::text) >= 1 AND jsonb_array_length(lifecycle_configuration -> 'rules'::text) <= 1000     ELSE false END) | True | False |
| storage | buckets | buckets_lifecycle_configuration_standard_only_check | c | CHECK (type = 'STANDARD'::storage.buckettype OR lifecycle_configuration IS NULL AND lifecycle_configuration_generation IS NULL) | True | False |
| storage | buckets | buckets_versioning_standard_only_check | c | CHECK (type = 'STANDARD'::storage.buckettype OR versioning_status = 'DISABLED'::text) | True | False |
| storage | buckets | buckets_versioning_status_check | c | CHECK (versioning_status = ANY (ARRAY['DISABLED'::text, 'ENABLED'::text, 'SUSPENDED'::text])) | True | False |
| storage | buckets | buckets_pkey | p | PRIMARY KEY (id) | True | False |
| storage | buckets_analytics | buckets_analytics_pkey | p | PRIMARY KEY (id) | True | False |
| storage | buckets_vectors | buckets_vectors_pkey | p | PRIMARY KEY (id) | True | False |
| storage | lifecycle_abandoned_artifacts | lifecycle_abandoned_artifacts_pkey | p | PRIMARY KEY (bucket_id, key) | True | False |
| storage | migrations | migrations_pkey | p | PRIMARY KEY (id) | True | False |
| storage | migrations | migrations_name_key | u | UNIQUE (name) | True | False |
| storage | objects | objects_bucketId_fkey | f | FOREIGN KEY (bucket_id) REFERENCES storage.buckets(id) | True | False |
| storage | objects | objects_pkey | p | PRIMARY KEY (id) | True | False |
| storage | s3_multipart_uploads | s3_multipart_uploads_bucket_id_fkey | f | FOREIGN KEY (bucket_id) REFERENCES storage.buckets(id) | True | False |
| storage | s3_multipart_uploads | s3_multipart_uploads_pkey | p | PRIMARY KEY (id) | True | False |
| storage | s3_multipart_uploads_parts | s3_multipart_uploads_parts_bucket_id_fkey | f | FOREIGN KEY (bucket_id) REFERENCES storage.buckets(id) | True | False |
| storage | s3_multipart_uploads_parts | s3_multipart_uploads_parts_upload_id_fkey | f | FOREIGN KEY (upload_id) REFERENCES storage.s3_multipart_uploads(id) ON DELETE CASCADE | True | False |
| storage | s3_multipart_uploads_parts | s3_multipart_uploads_parts_pkey | p | PRIMARY KEY (id) | True | False |
| storage | vector_indexes | vector_indexes_bucket_id_fkey | f | FOREIGN KEY (bucket_id) REFERENCES storage.buckets_vectors(id) | True | False |
| storage | vector_indexes | vector_indexes_pkey | p | PRIMARY KEY (id) | True | False |
| vault | secrets | secrets_pkey | p | PRIMARY KEY (id) | True | False |

### Tous les index

| Schéma | Relation | Index | Définition |
|---|---|---|---|
| auth | audit_log_entries | audit_log_entries_pkey | CREATE UNIQUE INDEX audit_log_entries_pkey ON auth.audit_log_entries USING btree (id) |
| auth | audit_log_entries | audit_logs_instance_id_idx | CREATE INDEX audit_logs_instance_id_idx ON auth.audit_log_entries USING btree (instance_id) |
| auth | custom_oauth_providers | custom_oauth_providers_created_at_idx | CREATE INDEX custom_oauth_providers_created_at_idx ON auth.custom_oauth_providers USING btree (created_at) |
| auth | custom_oauth_providers | custom_oauth_providers_enabled_idx | CREATE INDEX custom_oauth_providers_enabled_idx ON auth.custom_oauth_providers USING btree (enabled) |
| auth | custom_oauth_providers | custom_oauth_providers_identifier_idx | CREATE INDEX custom_oauth_providers_identifier_idx ON auth.custom_oauth_providers USING btree (identifier) |
| auth | custom_oauth_providers | custom_oauth_providers_identifier_key | CREATE UNIQUE INDEX custom_oauth_providers_identifier_key ON auth.custom_oauth_providers USING btree (identifier) |
| auth | custom_oauth_providers | custom_oauth_providers_pkey | CREATE UNIQUE INDEX custom_oauth_providers_pkey ON auth.custom_oauth_providers USING btree (id) |
| auth | custom_oauth_providers | custom_oauth_providers_provider_type_idx | CREATE INDEX custom_oauth_providers_provider_type_idx ON auth.custom_oauth_providers USING btree (provider_type) |
| auth | flow_state | flow_state_created_at_idx | CREATE INDEX flow_state_created_at_idx ON auth.flow_state USING btree (created_at DESC) |
| auth | flow_state | flow_state_pkey | CREATE UNIQUE INDEX flow_state_pkey ON auth.flow_state USING btree (id) |
| auth | flow_state | idx_auth_code | CREATE INDEX idx_auth_code ON auth.flow_state USING btree (auth_code) |
| auth | flow_state | idx_user_id_auth_method | CREATE INDEX idx_user_id_auth_method ON auth.flow_state USING btree (user_id, authentication_method) |
| auth | identities | identities_email_idx | CREATE INDEX identities_email_idx ON auth.identities USING btree (email text_pattern_ops) |
| auth | identities | identities_pkey | CREATE UNIQUE INDEX identities_pkey ON auth.identities USING btree (id) |
| auth | identities | identities_provider_id_provider_unique | CREATE UNIQUE INDEX identities_provider_id_provider_unique ON auth.identities USING btree (provider_id, provider) |
| auth | identities | identities_user_id_idx | CREATE INDEX identities_user_id_idx ON auth.identities USING btree (user_id) |
| auth | instances | instances_pkey | CREATE UNIQUE INDEX instances_pkey ON auth.instances USING btree (id) |
| auth | mfa_amr_claims | amr_id_pk | CREATE UNIQUE INDEX amr_id_pk ON auth.mfa_amr_claims USING btree (id) |
| auth | mfa_amr_claims | mfa_amr_claims_session_id_authentication_method_pkey | CREATE UNIQUE INDEX mfa_amr_claims_session_id_authentication_method_pkey ON auth.mfa_amr_claims USING btree (session_id, authentication_method) |
| auth | mfa_challenges | mfa_challenge_created_at_idx | CREATE INDEX mfa_challenge_created_at_idx ON auth.mfa_challenges USING btree (created_at DESC) |
| auth | mfa_challenges | mfa_challenges_pkey | CREATE UNIQUE INDEX mfa_challenges_pkey ON auth.mfa_challenges USING btree (id) |
| auth | mfa_factors | factor_id_created_at_idx | CREATE INDEX factor_id_created_at_idx ON auth.mfa_factors USING btree (user_id, created_at) |
| auth | mfa_factors | mfa_factors_last_challenged_at_key | CREATE UNIQUE INDEX mfa_factors_last_challenged_at_key ON auth.mfa_factors USING btree (last_challenged_at) |
| auth | mfa_factors | mfa_factors_pkey | CREATE UNIQUE INDEX mfa_factors_pkey ON auth.mfa_factors USING btree (id) |
| auth | mfa_factors | mfa_factors_user_friendly_name_unique | CREATE UNIQUE INDEX mfa_factors_user_friendly_name_unique ON auth.mfa_factors USING btree (friendly_name, user_id) WHERE (TRIM(BOTH FROM friendly_name) <> ''::text) |
| auth | mfa_factors | mfa_factors_user_id_idx | CREATE INDEX mfa_factors_user_id_idx ON auth.mfa_factors USING btree (user_id) |
| auth | mfa_factors | unique_phone_factor_per_user | CREATE UNIQUE INDEX unique_phone_factor_per_user ON auth.mfa_factors USING btree (user_id, phone) |
| auth | mfa_recovery_code_sets | mfa_recovery_code_sets_mfa_factor_id_key | CREATE UNIQUE INDEX mfa_recovery_code_sets_mfa_factor_id_key ON auth.mfa_recovery_code_sets USING btree (mfa_factor_id) |
| auth | mfa_recovery_code_sets | mfa_recovery_code_sets_pkey | CREATE UNIQUE INDEX mfa_recovery_code_sets_pkey ON auth.mfa_recovery_code_sets USING btree (id) |
| auth | mfa_recovery_code_sets | mfa_recovery_code_sets_user_id_key | CREATE UNIQUE INDEX mfa_recovery_code_sets_user_id_key ON auth.mfa_recovery_code_sets USING btree (user_id) |
| auth | mfa_recovery_codes | mfa_recovery_codes_pkey | CREATE UNIQUE INDEX mfa_recovery_codes_pkey ON auth.mfa_recovery_codes USING btree (id) |
| auth | mfa_recovery_codes | mfa_recovery_codes_set_id_idx | CREATE INDEX mfa_recovery_codes_set_id_idx ON auth.mfa_recovery_codes USING btree (mfa_recovery_code_set_id) |
| auth | oauth_authorizations | oauth_auth_pending_exp_idx | CREATE INDEX oauth_auth_pending_exp_idx ON auth.oauth_authorizations USING btree (expires_at) WHERE (status = 'pending'::auth.oauth_authorization_status) |
| auth | oauth_authorizations | oauth_authorizations_authorization_code_key | CREATE UNIQUE INDEX oauth_authorizations_authorization_code_key ON auth.oauth_authorizations USING btree (authorization_code) |
| auth | oauth_authorizations | oauth_authorizations_authorization_id_key | CREATE UNIQUE INDEX oauth_authorizations_authorization_id_key ON auth.oauth_authorizations USING btree (authorization_id) |
| auth | oauth_authorizations | oauth_authorizations_pkey | CREATE UNIQUE INDEX oauth_authorizations_pkey ON auth.oauth_authorizations USING btree (id) |
| auth | oauth_client_states | idx_oauth_client_states_created_at | CREATE INDEX idx_oauth_client_states_created_at ON auth.oauth_client_states USING btree (created_at) |
| auth | oauth_client_states | oauth_client_states_pkey | CREATE UNIQUE INDEX oauth_client_states_pkey ON auth.oauth_client_states USING btree (id) |
| auth | oauth_clients | oauth_clients_deleted_at_idx | CREATE INDEX oauth_clients_deleted_at_idx ON auth.oauth_clients USING btree (deleted_at) |
| auth | oauth_clients | oauth_clients_pkey | CREATE UNIQUE INDEX oauth_clients_pkey ON auth.oauth_clients USING btree (id) |
| auth | oauth_consents | oauth_consents_active_client_idx | CREATE INDEX oauth_consents_active_client_idx ON auth.oauth_consents USING btree (client_id) WHERE (revoked_at IS NULL) |
| auth | oauth_consents | oauth_consents_active_user_client_idx | CREATE INDEX oauth_consents_active_user_client_idx ON auth.oauth_consents USING btree (user_id, client_id) WHERE (revoked_at IS NULL) |
| auth | oauth_consents | oauth_consents_pkey | CREATE UNIQUE INDEX oauth_consents_pkey ON auth.oauth_consents USING btree (id) |
| auth | oauth_consents | oauth_consents_user_client_unique | CREATE UNIQUE INDEX oauth_consents_user_client_unique ON auth.oauth_consents USING btree (user_id, client_id) |
| auth | oauth_consents | oauth_consents_user_order_idx | CREATE INDEX oauth_consents_user_order_idx ON auth.oauth_consents USING btree (user_id, granted_at DESC) |
| auth | one_time_tokens | one_time_tokens_link_token_hash_hash_idx | CREATE INDEX one_time_tokens_link_token_hash_hash_idx ON auth.one_time_tokens USING hash (link_token_hash) |
| auth | one_time_tokens | one_time_tokens_pkey | CREATE UNIQUE INDEX one_time_tokens_pkey ON auth.one_time_tokens USING btree (id) |
| auth | one_time_tokens | one_time_tokens_relates_to_hash_idx | CREATE INDEX one_time_tokens_relates_to_hash_idx ON auth.one_time_tokens USING hash (relates_to) |
| auth | one_time_tokens | one_time_tokens_token_hash_hash_idx | CREATE INDEX one_time_tokens_token_hash_hash_idx ON auth.one_time_tokens USING hash (token_hash) |
| auth | one_time_tokens | one_time_tokens_user_id_token_type_key | CREATE UNIQUE INDEX one_time_tokens_user_id_token_type_key ON auth.one_time_tokens USING btree (user_id, token_type) |
| auth | refresh_tokens | refresh_tokens_instance_id_idx | CREATE INDEX refresh_tokens_instance_id_idx ON auth.refresh_tokens USING btree (instance_id) |
| auth | refresh_tokens | refresh_tokens_instance_id_user_id_idx | CREATE INDEX refresh_tokens_instance_id_user_id_idx ON auth.refresh_tokens USING btree (instance_id, user_id) |
| auth | refresh_tokens | refresh_tokens_parent_idx | CREATE INDEX refresh_tokens_parent_idx ON auth.refresh_tokens USING btree (parent) |
| auth | refresh_tokens | refresh_tokens_pkey | CREATE UNIQUE INDEX refresh_tokens_pkey ON auth.refresh_tokens USING btree (id) |
| auth | refresh_tokens | refresh_tokens_session_id_revoked_idx | CREATE INDEX refresh_tokens_session_id_revoked_idx ON auth.refresh_tokens USING btree (session_id, revoked) |
| auth | refresh_tokens | refresh_tokens_token_unique | CREATE UNIQUE INDEX refresh_tokens_token_unique ON auth.refresh_tokens USING btree (token) |
| auth | refresh_tokens | refresh_tokens_updated_at_idx | CREATE INDEX refresh_tokens_updated_at_idx ON auth.refresh_tokens USING btree (updated_at DESC) |
| auth | saml_providers | saml_providers_entity_id_key | CREATE UNIQUE INDEX saml_providers_entity_id_key ON auth.saml_providers USING btree (entity_id) |
| auth | saml_providers | saml_providers_pkey | CREATE UNIQUE INDEX saml_providers_pkey ON auth.saml_providers USING btree (id) |
| auth | saml_providers | saml_providers_sso_provider_id_idx | CREATE INDEX saml_providers_sso_provider_id_idx ON auth.saml_providers USING btree (sso_provider_id) |
| auth | saml_relay_states | saml_relay_states_created_at_idx | CREATE INDEX saml_relay_states_created_at_idx ON auth.saml_relay_states USING btree (created_at DESC) |
| auth | saml_relay_states | saml_relay_states_for_email_idx | CREATE INDEX saml_relay_states_for_email_idx ON auth.saml_relay_states USING btree (for_email) |
| auth | saml_relay_states | saml_relay_states_pkey | CREATE UNIQUE INDEX saml_relay_states_pkey ON auth.saml_relay_states USING btree (id) |
| auth | saml_relay_states | saml_relay_states_sso_provider_id_idx | CREATE INDEX saml_relay_states_sso_provider_id_idx ON auth.saml_relay_states USING btree (sso_provider_id) |
| auth | schema_migrations | schema_migrations_pkey | CREATE UNIQUE INDEX schema_migrations_pkey ON auth.schema_migrations USING btree (version) |
| auth | scim_tokens | scim_tokens_expires_at_idx | CREATE INDEX scim_tokens_expires_at_idx ON auth.scim_tokens USING btree (expires_at) |
| auth | scim_tokens | scim_tokens_pkey | CREATE UNIQUE INDEX scim_tokens_pkey ON auth.scim_tokens USING btree (id) |
| auth | scim_tokens | scim_tokens_revoked_at_idx | CREATE INDEX scim_tokens_revoked_at_idx ON auth.scim_tokens USING btree (revoked_at) |
| auth | scim_tokens | scim_tokens_sso_provider_id_idx | CREATE INDEX scim_tokens_sso_provider_id_idx ON auth.scim_tokens USING btree (sso_provider_id) |
| auth | scim_tokens | scim_tokens_token_hash_key | CREATE UNIQUE INDEX scim_tokens_token_hash_key ON auth.scim_tokens USING btree (token_hash) |
| auth | scim_users | scim_users_created_at_idx | CREATE INDEX scim_users_created_at_idx ON auth.scim_users USING btree (sso_provider_id, created_at, id) WHERE (deleted_at IS NULL) |
| auth | scim_users | scim_users_deleted_at_idx | CREATE INDEX scim_users_deleted_at_idx ON auth.scim_users USING btree (deleted_at) |
| auth | scim_users | scim_users_external_id_key | CREATE UNIQUE INDEX scim_users_external_id_key ON auth.scim_users USING btree (sso_provider_id, external_id) WHERE ((external_id IS NOT NULL) AND (deleted_at IS NULL)) |
| auth | scim_users | scim_users_id_idx | CREATE INDEX scim_users_id_idx ON auth.scim_users USING btree (sso_provider_id, id) WHERE (deleted_at IS NULL) |
| auth | scim_users | scim_users_pkey | CREATE UNIQUE INDEX scim_users_pkey ON auth.scim_users USING btree (id) |
| auth | scim_users | scim_users_sso_provider_id_idx | CREATE INDEX scim_users_sso_provider_id_idx ON auth.scim_users USING btree (sso_provider_id) |
| auth | scim_users | scim_users_updated_at_idx | CREATE INDEX scim_users_updated_at_idx ON auth.scim_users USING btree (sso_provider_id, updated_at, id) WHERE (deleted_at IS NULL) |
| auth | scim_users | scim_users_user_id_idx | CREATE INDEX scim_users_user_id_idx ON auth.scim_users USING btree (user_id) |
| auth | scim_users | scim_users_user_name_idx | CREATE INDEX scim_users_user_name_idx ON auth.scim_users USING btree (sso_provider_id, user_name COLLATE "C", id) WHERE (deleted_at IS NULL) |
| auth | scim_users | scim_users_user_name_key | CREATE UNIQUE INDEX scim_users_user_name_key ON auth.scim_users USING btree (sso_provider_id, user_name) WHERE (deleted_at IS NULL) |
| auth | sessions | sessions_not_after_idx | CREATE INDEX sessions_not_after_idx ON auth.sessions USING btree (not_after DESC) |
| auth | sessions | sessions_oauth_client_id_idx | CREATE INDEX sessions_oauth_client_id_idx ON auth.sessions USING btree (oauth_client_id) |
| auth | sessions | sessions_pkey | CREATE UNIQUE INDEX sessions_pkey ON auth.sessions USING btree (id) |
| auth | sessions | sessions_user_id_idx | CREATE INDEX sessions_user_id_idx ON auth.sessions USING btree (user_id) |
| auth | sessions | user_id_created_at_idx | CREATE INDEX user_id_created_at_idx ON auth.sessions USING btree (user_id, created_at) |
| auth | sso_domains | sso_domains_domain_idx | CREATE UNIQUE INDEX sso_domains_domain_idx ON auth.sso_domains USING btree (lower(domain)) |
| auth | sso_domains | sso_domains_pkey | CREATE UNIQUE INDEX sso_domains_pkey ON auth.sso_domains USING btree (id) |
| auth | sso_domains | sso_domains_sso_provider_id_idx | CREATE INDEX sso_domains_sso_provider_id_idx ON auth.sso_domains USING btree (sso_provider_id) |
| auth | sso_providers | sso_providers_pkey | CREATE UNIQUE INDEX sso_providers_pkey ON auth.sso_providers USING btree (id) |
| auth | sso_providers | sso_providers_resource_id_idx | CREATE UNIQUE INDEX sso_providers_resource_id_idx ON auth.sso_providers USING btree (lower(resource_id)) |
| auth | sso_providers | sso_providers_resource_id_pattern_idx | CREATE INDEX sso_providers_resource_id_pattern_idx ON auth.sso_providers USING btree (resource_id text_pattern_ops) |
| auth | users | confirmation_token_idx | CREATE UNIQUE INDEX confirmation_token_idx ON auth.users USING btree (confirmation_token) WHERE ((confirmation_token)::text !~ '^[0-9 ]*$'::text) |
| auth | users | email_change_token_current_idx | CREATE UNIQUE INDEX email_change_token_current_idx ON auth.users USING btree (email_change_token_current) WHERE ((email_change_token_current)::text !~ '^[0-9 ]*$'::text) |
| auth | users | email_change_token_new_idx | CREATE UNIQUE INDEX email_change_token_new_idx ON auth.users USING btree (email_change_token_new) WHERE ((email_change_token_new)::text !~ '^[0-9 ]*$'::text) |
| auth | users | idx_users_created_at_desc | CREATE INDEX idx_users_created_at_desc ON auth.users USING btree (created_at DESC) |
| auth | users | idx_users_email | CREATE INDEX idx_users_email ON auth.users USING btree (email) |
| auth | users | idx_users_last_sign_in_at_desc | CREATE INDEX idx_users_last_sign_in_at_desc ON auth.users USING btree (last_sign_in_at DESC) |
| auth | users | idx_users_name | CREATE INDEX idx_users_name ON auth.users USING btree (((raw_user_meta_data ->> 'name'::text))) WHERE ((raw_user_meta_data ->> 'name'::text) IS NOT NULL) |
| auth | users | reauthentication_token_idx | CREATE UNIQUE INDEX reauthentication_token_idx ON auth.users USING btree (reauthentication_token) WHERE ((reauthentication_token)::text !~ '^[0-9 ]*$'::text) |
| auth | users | recovery_token_idx | CREATE UNIQUE INDEX recovery_token_idx ON auth.users USING btree (recovery_token) WHERE ((recovery_token)::text !~ '^[0-9 ]*$'::text) |
| auth | users | users_email_partial_key | CREATE UNIQUE INDEX users_email_partial_key ON auth.users USING btree (email) WHERE (is_sso_user = false) |
| auth | users | users_instance_id_email_idx | CREATE INDEX users_instance_id_email_idx ON auth.users USING btree (instance_id, lower((email)::text)) |
| auth | users | users_instance_id_idx | CREATE INDEX users_instance_id_idx ON auth.users USING btree (instance_id) |
| auth | users | users_is_anonymous_idx | CREATE INDEX users_is_anonymous_idx ON auth.users USING btree (is_anonymous) |
| auth | users | users_phone_key | CREATE UNIQUE INDEX users_phone_key ON auth.users USING btree (phone) |
| auth | users | users_pkey | CREATE UNIQUE INDEX users_pkey ON auth.users USING btree (id) |
| auth | webauthn_challenges | webauthn_challenges_expires_at_idx | CREATE INDEX webauthn_challenges_expires_at_idx ON auth.webauthn_challenges USING btree (expires_at) |
| auth | webauthn_challenges | webauthn_challenges_pkey | CREATE UNIQUE INDEX webauthn_challenges_pkey ON auth.webauthn_challenges USING btree (id) |
| auth | webauthn_challenges | webauthn_challenges_user_id_idx | CREATE INDEX webauthn_challenges_user_id_idx ON auth.webauthn_challenges USING btree (user_id) |
| auth | webauthn_credentials | webauthn_credentials_credential_id_key | CREATE UNIQUE INDEX webauthn_credentials_credential_id_key ON auth.webauthn_credentials USING btree (credential_id) |
| auth | webauthn_credentials | webauthn_credentials_pkey | CREATE UNIQUE INDEX webauthn_credentials_pkey ON auth.webauthn_credentials USING btree (id) |
| auth | webauthn_credentials | webauthn_credentials_user_id_idx | CREATE INDEX webauthn_credentials_user_id_idx ON auth.webauthn_credentials USING btree (user_id) |
| public | migrations | PK_8c82d7f526340ab734260ea46be | CREATE UNIQUE INDEX "PK_8c82d7f526340ab734260ea46be" ON public.migrations USING btree (id) |
| realtime | messages | messages_pkey | CREATE UNIQUE INDEX messages_pkey ON ONLY realtime.messages USING btree (id, inserted_at) |
| realtime | messages | messages_replay_index | CREATE INDEX messages_replay_index ON ONLY realtime.messages USING btree (topic, inserted_at DESC, COALESCE(expires_at, 'infinity'::timestamp without time zone)) WHERE ((extension = 'broadcast'::text) AND (private = true)) |
| realtime | schema_migrations | schema_migrations_pkey | CREATE UNIQUE INDEX schema_migrations_pkey ON realtime.schema_migrations USING btree (version) |
| realtime | subscription | ix_realtime_subscription_entity | CREATE INDEX ix_realtime_subscription_entity ON realtime.subscription USING btree (entity) |
| realtime | subscription | pk_subscription | CREATE UNIQUE INDEX pk_subscription ON realtime.subscription USING btree (id) |
| realtime | subscription | subscription_subscription_id_entity_filters_hash_key | CREATE UNIQUE INDEX subscription_subscription_id_entity_filters_hash_key ON realtime.subscription USING btree (subscription_id, entity, realtime.filters_hash(filters), action_filter, COALESCE(selected_columns, '{}'::text[])) |
| storage | bucket_lifecycle_states | bucket_lifecycle_states_due_idx | CREATE INDEX bucket_lifecycle_states_due_idx ON storage.bucket_lifecycle_states USING btree (next_run_at, bucket_id) WHERE (next_run_at IS NOT NULL) |
| storage | bucket_lifecycle_states | bucket_lifecycle_states_pkey | CREATE UNIQUE INDEX bucket_lifecycle_states_pkey ON storage.bucket_lifecycle_states USING btree (bucket_id) |
| storage | buckets | bname | CREATE UNIQUE INDEX bname ON storage.buckets USING btree (name) |
| storage | buckets | buckets_pkey | CREATE UNIQUE INDEX buckets_pkey ON storage.buckets USING btree (id) |
| storage | buckets_analytics | buckets_analytics_pkey | CREATE UNIQUE INDEX buckets_analytics_pkey ON storage.buckets_analytics USING btree (id) |
| storage | buckets_analytics | buckets_analytics_unique_name_idx | CREATE UNIQUE INDEX buckets_analytics_unique_name_idx ON storage.buckets_analytics USING btree (name) WHERE (deleted_at IS NULL) |
| storage | buckets_vectors | buckets_vectors_pkey | CREATE UNIQUE INDEX buckets_vectors_pkey ON storage.buckets_vectors USING btree (id) |
| storage | lifecycle_abandoned_artifacts | lifecycle_abandoned_artifacts_attempted_at_idx | CREATE INDEX lifecycle_abandoned_artifacts_attempted_at_idx ON storage.lifecycle_abandoned_artifacts USING btree (attempted_at) |
| storage | lifecycle_abandoned_artifacts | lifecycle_abandoned_artifacts_pkey | CREATE UNIQUE INDEX lifecycle_abandoned_artifacts_pkey ON storage.lifecycle_abandoned_artifacts USING btree (bucket_id, key) |
| storage | migrations | migrations_name_key | CREATE UNIQUE INDEX migrations_name_key ON storage.migrations USING btree (name) |
| storage | migrations | migrations_pkey | CREATE UNIQUE INDEX migrations_pkey ON storage.migrations USING btree (id) |
| storage | objects | idx_objects_bucket_id_name | CREATE INDEX idx_objects_bucket_id_name ON storage.objects USING btree (bucket_id, name COLLATE "C") |
| storage | objects | idx_objects_bucket_id_name_lower | CREATE INDEX idx_objects_bucket_id_name_lower ON storage.objects USING btree (bucket_id, lower(name) COLLATE "C") |
| storage | objects | idx_objects_current_version | CREATE UNIQUE INDEX idx_objects_current_version ON storage.objects USING btree (bucket_id, name COLLATE "C") WHERE (archived_at IS NULL) |
| storage | objects | idx_objects_delete_markers | CREATE INDEX idx_objects_delete_markers ON storage.objects USING btree (bucket_id, name COLLATE "C") WHERE is_delete_marker |
| storage | objects | idx_objects_null_version | CREATE UNIQUE INDEX idx_objects_null_version ON storage.objects USING btree (bucket_id, name COLLATE "C") WHERE (NOT is_versioned) |
| storage | objects | name_prefix_search | CREATE INDEX name_prefix_search ON storage.objects USING btree (name text_pattern_ops) |
| storage | objects | objects_archived_due_idx | CREATE INDEX objects_archived_due_idx ON storage.objects USING btree (bucket_id, archived_at, name COLLATE "C") INCLUDE (id, version, is_delete_marker) WHERE (archived_at IS NOT NULL) |
| storage | objects | objects_archived_order_uq | CREATE UNIQUE INDEX objects_archived_order_uq ON storage.objects USING btree (bucket_id, name COLLATE "C", archived_at) WHERE (archived_at IS NOT NULL) |
| storage | objects | objects_bucket_id_name_version_key | CREATE UNIQUE INDEX objects_bucket_id_name_version_key ON storage.objects USING btree (bucket_id, name COLLATE "C", version) NULLS NOT DISTINCT |
| storage | objects | objects_pkey | CREATE UNIQUE INDEX objects_pkey ON storage.objects USING btree (id) |
| storage | s3_multipart_uploads | idx_multipart_uploads_list | CREATE INDEX idx_multipart_uploads_list ON storage.s3_multipart_uploads USING btree (bucket_id, key, created_at) |
| storage | s3_multipart_uploads | s3_multipart_uploads_pkey | CREATE UNIQUE INDEX s3_multipart_uploads_pkey ON storage.s3_multipart_uploads USING btree (id) |
| storage | s3_multipart_uploads_parts | idx_multipart_uploads_parts_upload_part | CREATE INDEX idx_multipart_uploads_parts_upload_part ON storage.s3_multipart_uploads_parts USING btree (upload_id, part_number) |
| storage | s3_multipart_uploads_parts | s3_multipart_uploads_parts_pkey | CREATE UNIQUE INDEX s3_multipart_uploads_parts_pkey ON storage.s3_multipart_uploads_parts USING btree (id) |
| storage | vector_indexes | vector_indexes_name_bucket_id_idx | CREATE UNIQUE INDEX vector_indexes_name_bucket_id_idx ON storage.vector_indexes USING btree (name, bucket_id) |
| storage | vector_indexes | vector_indexes_pkey | CREATE UNIQUE INDEX vector_indexes_pkey ON storage.vector_indexes USING btree (id) |
| vault | secrets | secrets_name_idx | CREATE UNIQUE INDEX secrets_name_idx ON vault.secrets USING btree (name) WHERE (name IS NOT NULL) |
| vault | secrets | secrets_pkey | CREATE UNIQUE INDEX secrets_pkey ON vault.secrets USING btree (id) |

### Types et extensions

| Schéma | Type | Genre | Labels enum | Type de base domaine |
|---|---|---|---|---|
| auth | aal_level | e | aal1, aal2, aal3 |  |
| auth | audit_log_entries | c |  |  |
| auth | code_challenge_method | e | s256, plain |  |
| auth | custom_oauth_providers | c |  |  |
| auth | factor_status | e | unverified, verified |  |
| auth | factor_type | e | totp, webauthn, phone, recovery_code |  |
| auth | flow_state | c |  |  |
| auth | identities | c |  |  |
| auth | instances | c |  |  |
| auth | mfa_amr_claims | c |  |  |
| auth | mfa_challenges | c |  |  |
| auth | mfa_factors | c |  |  |
| auth | mfa_recovery_code_sets | c |  |  |
| auth | mfa_recovery_codes | c |  |  |
| auth | oauth_authorization_status | e | pending, approved, denied, expired |  |
| auth | oauth_authorizations | c |  |  |
| auth | oauth_client_states | c |  |  |
| auth | oauth_client_type | e | public, confidential |  |
| auth | oauth_clients | c |  |  |
| auth | oauth_consents | c |  |  |
| auth | oauth_registration_type | e | dynamic, manual |  |
| auth | oauth_response_type | e | code |  |
| auth | one_time_token_type | e | confirmation_token, reauthentication_token, recovery_token, email_change_token_new, email_change_token_current, phone_change_token |  |
| auth | one_time_tokens | c |  |  |
| auth | refresh_tokens | c |  |  |
| auth | saml_providers | c |  |  |
| auth | saml_relay_states | c |  |  |
| auth | schema_migrations | c |  |  |
| auth | scim_tokens | c |  |  |
| auth | scim_users | c |  |  |
| auth | sessions | c |  |  |
| auth | sso_domains | c |  |  |
| auth | sso_providers | c |  |  |
| auth | users | c |  |  |
| auth | webauthn_challenges | c |  |  |
| auth | webauthn_credentials | c |  |  |
| extensions | pg_stat_statements | c |  |  |
| extensions | pg_stat_statements_info | c |  |  |
| public | migrations | c |  |  |
| realtime | action | e | INSERT, UPDATE, DELETE, TRUNCATE, ERROR |  |
| realtime | equality_op | e | eq, neq, lt, lte, gt, gte, in, like, ilike, is, match, imatch, isdistinct |  |
| realtime | messages | c |  |  |
| realtime | schema_migrations | c |  |  |
| realtime | subscription | c |  |  |
| realtime | user_defined_filter | c |  |  |
| realtime | wal_column | c |  |  |
| realtime | wal_rls | c |  |  |
| storage | bucket_lifecycle_states | c |  |  |
| storage | buckets | c |  |  |
| storage | buckets_analytics | c |  |  |
| storage | buckets_vectors | c |  |  |
| storage | buckettype | e | STANDARD, ANALYTICS, VECTOR |  |
| storage | lifecycle_abandoned_artifacts | c |  |  |
| storage | migrations | c |  |  |
| storage | objects | c |  |  |
| storage | s3_multipart_uploads | c |  |  |
| storage | s3_multipart_uploads_parts | c |  |  |
| storage | vector_indexes | c |  |  |
| vault | decrypted_secrets | c |  |  |
| vault | secrets | c |  |  |

| Extension | Version | Schéma | Propriétaire |
|---|---|---|---|
| pg_stat_statements | 1.11 | extensions | postgres |
| pgcrypto | 1.3 | extensions | postgres |
| plpgsql | 1.0 | pg_catalog | supabase_admin |
| supabase_vault | 0.3.2 | vault | supabase_admin |
| uuid-ossp | 1.1 | extensions | postgres |

### Politiques RLS

Aucune ligne de politique RLS observée dans les catalogues interrogés.

### Privilèges de relations

| Schéma | Relation | Bénéficiaire | Privilège | Délégable |
|---|---|---|---|---:|
| auth | audit_log_entries | dashboard_user | DELETE | False |
| auth | audit_log_entries | dashboard_user | INSERT | False |
| auth | audit_log_entries | dashboard_user | MAINTAIN | False |
| auth | audit_log_entries | dashboard_user | REFERENCES | False |
| auth | audit_log_entries | dashboard_user | SELECT | False |
| auth | audit_log_entries | dashboard_user | TRIGGER | False |
| auth | audit_log_entries | dashboard_user | TRUNCATE | False |
| auth | audit_log_entries | dashboard_user | UPDATE | False |
| auth | audit_log_entries | postgres | DELETE | False |
| auth | audit_log_entries | postgres | INSERT | False |
| auth | audit_log_entries | postgres | MAINTAIN | False |
| auth | audit_log_entries | postgres | REFERENCES | False |
| auth | audit_log_entries | postgres | SELECT | True |
| auth | audit_log_entries | postgres | TRIGGER | False |
| auth | audit_log_entries | postgres | TRUNCATE | False |
| auth | audit_log_entries | postgres | UPDATE | False |
| auth | audit_log_entries | supabase_auth_admin | DELETE | False |
| auth | audit_log_entries | supabase_auth_admin | INSERT | False |
| auth | audit_log_entries | supabase_auth_admin | MAINTAIN | False |
| auth | audit_log_entries | supabase_auth_admin | REFERENCES | False |
| auth | audit_log_entries | supabase_auth_admin | SELECT | False |
| auth | audit_log_entries | supabase_auth_admin | TRIGGER | False |
| auth | audit_log_entries | supabase_auth_admin | TRUNCATE | False |
| auth | audit_log_entries | supabase_auth_admin | UPDATE | False |
| auth | custom_oauth_providers | dashboard_user | DELETE | False |
| auth | custom_oauth_providers | dashboard_user | INSERT | False |
| auth | custom_oauth_providers | dashboard_user | MAINTAIN | False |
| auth | custom_oauth_providers | dashboard_user | REFERENCES | False |
| auth | custom_oauth_providers | dashboard_user | SELECT | False |
| auth | custom_oauth_providers | dashboard_user | TRIGGER | False |
| auth | custom_oauth_providers | dashboard_user | TRUNCATE | False |
| auth | custom_oauth_providers | dashboard_user | UPDATE | False |
| auth | custom_oauth_providers | postgres | DELETE | False |
| auth | custom_oauth_providers | postgres | INSERT | False |
| auth | custom_oauth_providers | postgres | MAINTAIN | False |
| auth | custom_oauth_providers | postgres | REFERENCES | False |
| auth | custom_oauth_providers | postgres | SELECT | False |
| auth | custom_oauth_providers | postgres | TRIGGER | False |
| auth | custom_oauth_providers | postgres | TRUNCATE | False |
| auth | custom_oauth_providers | postgres | UPDATE | False |
| auth | custom_oauth_providers | supabase_auth_admin | DELETE | False |
| auth | custom_oauth_providers | supabase_auth_admin | INSERT | False |
| auth | custom_oauth_providers | supabase_auth_admin | MAINTAIN | False |
| auth | custom_oauth_providers | supabase_auth_admin | REFERENCES | False |
| auth | custom_oauth_providers | supabase_auth_admin | SELECT | False |
| auth | custom_oauth_providers | supabase_auth_admin | TRIGGER | False |
| auth | custom_oauth_providers | supabase_auth_admin | TRUNCATE | False |
| auth | custom_oauth_providers | supabase_auth_admin | UPDATE | False |
| auth | flow_state | dashboard_user | DELETE | False |
| auth | flow_state | dashboard_user | INSERT | False |
| auth | flow_state | dashboard_user | MAINTAIN | False |
| auth | flow_state | dashboard_user | REFERENCES | False |
| auth | flow_state | dashboard_user | SELECT | False |
| auth | flow_state | dashboard_user | TRIGGER | False |
| auth | flow_state | dashboard_user | TRUNCATE | False |
| auth | flow_state | dashboard_user | UPDATE | False |
| auth | flow_state | postgres | DELETE | False |
| auth | flow_state | postgres | INSERT | False |
| auth | flow_state | postgres | MAINTAIN | False |
| auth | flow_state | postgres | REFERENCES | False |
| auth | flow_state | postgres | SELECT | True |
| auth | flow_state | postgres | TRIGGER | False |
| auth | flow_state | postgres | TRUNCATE | False |
| auth | flow_state | postgres | UPDATE | False |
| auth | flow_state | supabase_auth_admin | DELETE | False |
| auth | flow_state | supabase_auth_admin | INSERT | False |
| auth | flow_state | supabase_auth_admin | MAINTAIN | False |
| auth | flow_state | supabase_auth_admin | REFERENCES | False |
| auth | flow_state | supabase_auth_admin | SELECT | False |
| auth | flow_state | supabase_auth_admin | TRIGGER | False |
| auth | flow_state | supabase_auth_admin | TRUNCATE | False |
| auth | flow_state | supabase_auth_admin | UPDATE | False |
| auth | identities | dashboard_user | DELETE | False |
| auth | identities | dashboard_user | INSERT | False |
| auth | identities | dashboard_user | MAINTAIN | False |
| auth | identities | dashboard_user | REFERENCES | False |
| auth | identities | dashboard_user | SELECT | False |
| auth | identities | dashboard_user | TRIGGER | False |
| auth | identities | dashboard_user | TRUNCATE | False |
| auth | identities | dashboard_user | UPDATE | False |
| auth | identities | postgres | DELETE | False |
| auth | identities | postgres | INSERT | False |
| auth | identities | postgres | MAINTAIN | False |
| auth | identities | postgres | REFERENCES | False |
| auth | identities | postgres | SELECT | True |
| auth | identities | postgres | TRIGGER | False |
| auth | identities | postgres | TRUNCATE | False |
| auth | identities | postgres | UPDATE | False |
| auth | identities | supabase_auth_admin | DELETE | False |
| auth | identities | supabase_auth_admin | INSERT | False |
| auth | identities | supabase_auth_admin | MAINTAIN | False |
| auth | identities | supabase_auth_admin | REFERENCES | False |
| auth | identities | supabase_auth_admin | SELECT | False |
| auth | identities | supabase_auth_admin | TRIGGER | False |
| auth | identities | supabase_auth_admin | TRUNCATE | False |
| auth | identities | supabase_auth_admin | UPDATE | False |
| auth | instances | dashboard_user | DELETE | False |
| auth | instances | dashboard_user | INSERT | False |
| auth | instances | dashboard_user | MAINTAIN | False |
| auth | instances | dashboard_user | REFERENCES | False |
| auth | instances | dashboard_user | SELECT | False |
| auth | instances | dashboard_user | TRIGGER | False |
| auth | instances | dashboard_user | TRUNCATE | False |
| auth | instances | dashboard_user | UPDATE | False |
| auth | instances | postgres | DELETE | False |
| auth | instances | postgres | INSERT | False |
| auth | instances | postgres | MAINTAIN | False |
| auth | instances | postgres | REFERENCES | False |
| auth | instances | postgres | SELECT | True |
| auth | instances | postgres | TRIGGER | False |
| auth | instances | postgres | TRUNCATE | False |
| auth | instances | postgres | UPDATE | False |
| auth | instances | supabase_auth_admin | DELETE | False |
| auth | instances | supabase_auth_admin | INSERT | False |
| auth | instances | supabase_auth_admin | MAINTAIN | False |
| auth | instances | supabase_auth_admin | REFERENCES | False |
| auth | instances | supabase_auth_admin | SELECT | False |
| auth | instances | supabase_auth_admin | TRIGGER | False |
| auth | instances | supabase_auth_admin | TRUNCATE | False |
| auth | instances | supabase_auth_admin | UPDATE | False |
| auth | mfa_amr_claims | dashboard_user | DELETE | False |
| auth | mfa_amr_claims | dashboard_user | INSERT | False |
| auth | mfa_amr_claims | dashboard_user | MAINTAIN | False |
| auth | mfa_amr_claims | dashboard_user | REFERENCES | False |
| auth | mfa_amr_claims | dashboard_user | SELECT | False |
| auth | mfa_amr_claims | dashboard_user | TRIGGER | False |
| auth | mfa_amr_claims | dashboard_user | TRUNCATE | False |
| auth | mfa_amr_claims | dashboard_user | UPDATE | False |
| auth | mfa_amr_claims | postgres | DELETE | False |
| auth | mfa_amr_claims | postgres | INSERT | False |
| auth | mfa_amr_claims | postgres | MAINTAIN | False |
| auth | mfa_amr_claims | postgres | REFERENCES | False |
| auth | mfa_amr_claims | postgres | SELECT | True |
| auth | mfa_amr_claims | postgres | TRIGGER | False |
| auth | mfa_amr_claims | postgres | TRUNCATE | False |
| auth | mfa_amr_claims | postgres | UPDATE | False |
| auth | mfa_amr_claims | supabase_auth_admin | DELETE | False |
| auth | mfa_amr_claims | supabase_auth_admin | INSERT | False |
| auth | mfa_amr_claims | supabase_auth_admin | MAINTAIN | False |
| auth | mfa_amr_claims | supabase_auth_admin | REFERENCES | False |
| auth | mfa_amr_claims | supabase_auth_admin | SELECT | False |
| auth | mfa_amr_claims | supabase_auth_admin | TRIGGER | False |
| auth | mfa_amr_claims | supabase_auth_admin | TRUNCATE | False |
| auth | mfa_amr_claims | supabase_auth_admin | UPDATE | False |
| auth | mfa_challenges | dashboard_user | DELETE | False |
| auth | mfa_challenges | dashboard_user | INSERT | False |
| auth | mfa_challenges | dashboard_user | MAINTAIN | False |
| auth | mfa_challenges | dashboard_user | REFERENCES | False |
| auth | mfa_challenges | dashboard_user | SELECT | False |
| auth | mfa_challenges | dashboard_user | TRIGGER | False |
| auth | mfa_challenges | dashboard_user | TRUNCATE | False |
| auth | mfa_challenges | dashboard_user | UPDATE | False |
| auth | mfa_challenges | postgres | DELETE | False |
| auth | mfa_challenges | postgres | INSERT | False |
| auth | mfa_challenges | postgres | MAINTAIN | False |
| auth | mfa_challenges | postgres | REFERENCES | False |
| auth | mfa_challenges | postgres | SELECT | True |
| auth | mfa_challenges | postgres | TRIGGER | False |
| auth | mfa_challenges | postgres | TRUNCATE | False |
| auth | mfa_challenges | postgres | UPDATE | False |
| auth | mfa_challenges | supabase_auth_admin | DELETE | False |
| auth | mfa_challenges | supabase_auth_admin | INSERT | False |
| auth | mfa_challenges | supabase_auth_admin | MAINTAIN | False |
| auth | mfa_challenges | supabase_auth_admin | REFERENCES | False |
| auth | mfa_challenges | supabase_auth_admin | SELECT | False |
| auth | mfa_challenges | supabase_auth_admin | TRIGGER | False |
| auth | mfa_challenges | supabase_auth_admin | TRUNCATE | False |
| auth | mfa_challenges | supabase_auth_admin | UPDATE | False |
| auth | mfa_factors | dashboard_user | DELETE | False |
| auth | mfa_factors | dashboard_user | INSERT | False |
| auth | mfa_factors | dashboard_user | MAINTAIN | False |
| auth | mfa_factors | dashboard_user | REFERENCES | False |
| auth | mfa_factors | dashboard_user | SELECT | False |
| auth | mfa_factors | dashboard_user | TRIGGER | False |
| auth | mfa_factors | dashboard_user | TRUNCATE | False |
| auth | mfa_factors | dashboard_user | UPDATE | False |
| auth | mfa_factors | postgres | DELETE | False |
| auth | mfa_factors | postgres | INSERT | False |
| auth | mfa_factors | postgres | MAINTAIN | False |
| auth | mfa_factors | postgres | REFERENCES | False |
| auth | mfa_factors | postgres | SELECT | True |
| auth | mfa_factors | postgres | TRIGGER | False |
| auth | mfa_factors | postgres | TRUNCATE | False |
| auth | mfa_factors | postgres | UPDATE | False |
| auth | mfa_factors | supabase_auth_admin | DELETE | False |
| auth | mfa_factors | supabase_auth_admin | INSERT | False |
| auth | mfa_factors | supabase_auth_admin | MAINTAIN | False |
| auth | mfa_factors | supabase_auth_admin | REFERENCES | False |
| auth | mfa_factors | supabase_auth_admin | SELECT | False |
| auth | mfa_factors | supabase_auth_admin | TRIGGER | False |
| auth | mfa_factors | supabase_auth_admin | TRUNCATE | False |
| auth | mfa_factors | supabase_auth_admin | UPDATE | False |
| auth | mfa_recovery_code_sets | dashboard_user | DELETE | False |
| auth | mfa_recovery_code_sets | dashboard_user | INSERT | False |
| auth | mfa_recovery_code_sets | dashboard_user | MAINTAIN | False |
| auth | mfa_recovery_code_sets | dashboard_user | REFERENCES | False |
| auth | mfa_recovery_code_sets | dashboard_user | SELECT | False |
| auth | mfa_recovery_code_sets | dashboard_user | TRIGGER | False |
| auth | mfa_recovery_code_sets | dashboard_user | TRUNCATE | False |
| auth | mfa_recovery_code_sets | dashboard_user | UPDATE | False |
| auth | mfa_recovery_code_sets | postgres | DELETE | False |
| auth | mfa_recovery_code_sets | postgres | INSERT | False |
| auth | mfa_recovery_code_sets | postgres | MAINTAIN | False |
| auth | mfa_recovery_code_sets | postgres | REFERENCES | False |
| auth | mfa_recovery_code_sets | postgres | SELECT | False |
| auth | mfa_recovery_code_sets | postgres | TRIGGER | False |
| auth | mfa_recovery_code_sets | postgres | TRUNCATE | False |
| auth | mfa_recovery_code_sets | postgres | UPDATE | False |
| auth | mfa_recovery_code_sets | supabase_auth_admin | DELETE | False |
| auth | mfa_recovery_code_sets | supabase_auth_admin | INSERT | False |
| auth | mfa_recovery_code_sets | supabase_auth_admin | MAINTAIN | False |
| auth | mfa_recovery_code_sets | supabase_auth_admin | REFERENCES | False |
| auth | mfa_recovery_code_sets | supabase_auth_admin | SELECT | False |
| auth | mfa_recovery_code_sets | supabase_auth_admin | TRIGGER | False |
| auth | mfa_recovery_code_sets | supabase_auth_admin | TRUNCATE | False |
| auth | mfa_recovery_code_sets | supabase_auth_admin | UPDATE | False |
| auth | mfa_recovery_codes | dashboard_user | DELETE | False |
| auth | mfa_recovery_codes | dashboard_user | INSERT | False |
| auth | mfa_recovery_codes | dashboard_user | MAINTAIN | False |
| auth | mfa_recovery_codes | dashboard_user | REFERENCES | False |
| auth | mfa_recovery_codes | dashboard_user | SELECT | False |
| auth | mfa_recovery_codes | dashboard_user | TRIGGER | False |
| auth | mfa_recovery_codes | dashboard_user | TRUNCATE | False |
| auth | mfa_recovery_codes | dashboard_user | UPDATE | False |
| auth | mfa_recovery_codes | postgres | DELETE | False |
| auth | mfa_recovery_codes | postgres | INSERT | False |
| auth | mfa_recovery_codes | postgres | MAINTAIN | False |
| auth | mfa_recovery_codes | postgres | REFERENCES | False |
| auth | mfa_recovery_codes | postgres | SELECT | False |
| auth | mfa_recovery_codes | postgres | TRIGGER | False |
| auth | mfa_recovery_codes | postgres | TRUNCATE | False |
| auth | mfa_recovery_codes | postgres | UPDATE | False |
| auth | mfa_recovery_codes | supabase_auth_admin | DELETE | False |
| auth | mfa_recovery_codes | supabase_auth_admin | INSERT | False |
| auth | mfa_recovery_codes | supabase_auth_admin | MAINTAIN | False |
| auth | mfa_recovery_codes | supabase_auth_admin | REFERENCES | False |
| auth | mfa_recovery_codes | supabase_auth_admin | SELECT | False |
| auth | mfa_recovery_codes | supabase_auth_admin | TRIGGER | False |
| auth | mfa_recovery_codes | supabase_auth_admin | TRUNCATE | False |
| auth | mfa_recovery_codes | supabase_auth_admin | UPDATE | False |
| auth | oauth_authorizations | dashboard_user | DELETE | False |
| auth | oauth_authorizations | dashboard_user | INSERT | False |
| auth | oauth_authorizations | dashboard_user | MAINTAIN | False |
| auth | oauth_authorizations | dashboard_user | REFERENCES | False |
| auth | oauth_authorizations | dashboard_user | SELECT | False |
| auth | oauth_authorizations | dashboard_user | TRIGGER | False |
| auth | oauth_authorizations | dashboard_user | TRUNCATE | False |
| auth | oauth_authorizations | dashboard_user | UPDATE | False |
| auth | oauth_authorizations | postgres | DELETE | False |
| auth | oauth_authorizations | postgres | INSERT | False |
| auth | oauth_authorizations | postgres | MAINTAIN | False |
| auth | oauth_authorizations | postgres | REFERENCES | False |
| auth | oauth_authorizations | postgres | SELECT | False |
| auth | oauth_authorizations | postgres | TRIGGER | False |
| auth | oauth_authorizations | postgres | TRUNCATE | False |
| auth | oauth_authorizations | postgres | UPDATE | False |
| auth | oauth_authorizations | supabase_auth_admin | DELETE | False |
| auth | oauth_authorizations | supabase_auth_admin | INSERT | False |
| auth | oauth_authorizations | supabase_auth_admin | MAINTAIN | False |
| auth | oauth_authorizations | supabase_auth_admin | REFERENCES | False |
| auth | oauth_authorizations | supabase_auth_admin | SELECT | False |
| auth | oauth_authorizations | supabase_auth_admin | TRIGGER | False |
| auth | oauth_authorizations | supabase_auth_admin | TRUNCATE | False |
| auth | oauth_authorizations | supabase_auth_admin | UPDATE | False |
| auth | oauth_client_states | dashboard_user | DELETE | False |
| auth | oauth_client_states | dashboard_user | INSERT | False |
| auth | oauth_client_states | dashboard_user | MAINTAIN | False |
| auth | oauth_client_states | dashboard_user | REFERENCES | False |
| auth | oauth_client_states | dashboard_user | SELECT | False |
| auth | oauth_client_states | dashboard_user | TRIGGER | False |
| auth | oauth_client_states | dashboard_user | TRUNCATE | False |
| auth | oauth_client_states | dashboard_user | UPDATE | False |
| auth | oauth_client_states | postgres | DELETE | False |
| auth | oauth_client_states | postgres | INSERT | False |
| auth | oauth_client_states | postgres | MAINTAIN | False |
| auth | oauth_client_states | postgres | REFERENCES | False |
| auth | oauth_client_states | postgres | SELECT | False |
| auth | oauth_client_states | postgres | TRIGGER | False |
| auth | oauth_client_states | postgres | TRUNCATE | False |
| auth | oauth_client_states | postgres | UPDATE | False |
| auth | oauth_client_states | supabase_auth_admin | DELETE | False |
| auth | oauth_client_states | supabase_auth_admin | INSERT | False |
| auth | oauth_client_states | supabase_auth_admin | MAINTAIN | False |
| auth | oauth_client_states | supabase_auth_admin | REFERENCES | False |
| auth | oauth_client_states | supabase_auth_admin | SELECT | False |
| auth | oauth_client_states | supabase_auth_admin | TRIGGER | False |
| auth | oauth_client_states | supabase_auth_admin | TRUNCATE | False |
| auth | oauth_client_states | supabase_auth_admin | UPDATE | False |
| auth | oauth_clients | dashboard_user | DELETE | False |
| auth | oauth_clients | dashboard_user | INSERT | False |
| auth | oauth_clients | dashboard_user | MAINTAIN | False |
| auth | oauth_clients | dashboard_user | REFERENCES | False |
| auth | oauth_clients | dashboard_user | SELECT | False |
| auth | oauth_clients | dashboard_user | TRIGGER | False |
| auth | oauth_clients | dashboard_user | TRUNCATE | False |
| auth | oauth_clients | dashboard_user | UPDATE | False |
| auth | oauth_clients | postgres | DELETE | False |
| auth | oauth_clients | postgres | INSERT | False |
| auth | oauth_clients | postgres | MAINTAIN | False |
| auth | oauth_clients | postgres | REFERENCES | False |
| auth | oauth_clients | postgres | SELECT | False |
| auth | oauth_clients | postgres | TRIGGER | False |
| auth | oauth_clients | postgres | TRUNCATE | False |
| auth | oauth_clients | postgres | UPDATE | False |
| auth | oauth_clients | supabase_auth_admin | DELETE | False |
| auth | oauth_clients | supabase_auth_admin | INSERT | False |
| auth | oauth_clients | supabase_auth_admin | MAINTAIN | False |
| auth | oauth_clients | supabase_auth_admin | REFERENCES | False |
| auth | oauth_clients | supabase_auth_admin | SELECT | False |
| auth | oauth_clients | supabase_auth_admin | TRIGGER | False |
| auth | oauth_clients | supabase_auth_admin | TRUNCATE | False |
| auth | oauth_clients | supabase_auth_admin | UPDATE | False |
| auth | oauth_consents | dashboard_user | DELETE | False |
| auth | oauth_consents | dashboard_user | INSERT | False |
| auth | oauth_consents | dashboard_user | MAINTAIN | False |
| auth | oauth_consents | dashboard_user | REFERENCES | False |
| auth | oauth_consents | dashboard_user | SELECT | False |
| auth | oauth_consents | dashboard_user | TRIGGER | False |
| auth | oauth_consents | dashboard_user | TRUNCATE | False |
| auth | oauth_consents | dashboard_user | UPDATE | False |
| auth | oauth_consents | postgres | DELETE | False |
| auth | oauth_consents | postgres | INSERT | False |
| auth | oauth_consents | postgres | MAINTAIN | False |
| auth | oauth_consents | postgres | REFERENCES | False |
| auth | oauth_consents | postgres | SELECT | False |
| auth | oauth_consents | postgres | TRIGGER | False |
| auth | oauth_consents | postgres | TRUNCATE | False |
| auth | oauth_consents | postgres | UPDATE | False |
| auth | oauth_consents | supabase_auth_admin | DELETE | False |
| auth | oauth_consents | supabase_auth_admin | INSERT | False |
| auth | oauth_consents | supabase_auth_admin | MAINTAIN | False |
| auth | oauth_consents | supabase_auth_admin | REFERENCES | False |
| auth | oauth_consents | supabase_auth_admin | SELECT | False |
| auth | oauth_consents | supabase_auth_admin | TRIGGER | False |
| auth | oauth_consents | supabase_auth_admin | TRUNCATE | False |
| auth | oauth_consents | supabase_auth_admin | UPDATE | False |
| auth | one_time_tokens | dashboard_user | DELETE | False |
| auth | one_time_tokens | dashboard_user | INSERT | False |
| auth | one_time_tokens | dashboard_user | MAINTAIN | False |
| auth | one_time_tokens | dashboard_user | REFERENCES | False |
| auth | one_time_tokens | dashboard_user | SELECT | False |
| auth | one_time_tokens | dashboard_user | TRIGGER | False |
| auth | one_time_tokens | dashboard_user | TRUNCATE | False |
| auth | one_time_tokens | dashboard_user | UPDATE | False |
| auth | one_time_tokens | postgres | DELETE | False |
| auth | one_time_tokens | postgres | INSERT | False |
| auth | one_time_tokens | postgres | MAINTAIN | False |
| auth | one_time_tokens | postgres | REFERENCES | False |
| auth | one_time_tokens | postgres | SELECT | True |
| auth | one_time_tokens | postgres | TRIGGER | False |
| auth | one_time_tokens | postgres | TRUNCATE | False |
| auth | one_time_tokens | postgres | UPDATE | False |
| auth | one_time_tokens | supabase_auth_admin | DELETE | False |
| auth | one_time_tokens | supabase_auth_admin | INSERT | False |
| auth | one_time_tokens | supabase_auth_admin | MAINTAIN | False |
| auth | one_time_tokens | supabase_auth_admin | REFERENCES | False |
| auth | one_time_tokens | supabase_auth_admin | SELECT | False |
| auth | one_time_tokens | supabase_auth_admin | TRIGGER | False |
| auth | one_time_tokens | supabase_auth_admin | TRUNCATE | False |
| auth | one_time_tokens | supabase_auth_admin | UPDATE | False |
| auth | refresh_tokens | dashboard_user | DELETE | False |
| auth | refresh_tokens | dashboard_user | INSERT | False |
| auth | refresh_tokens | dashboard_user | MAINTAIN | False |
| auth | refresh_tokens | dashboard_user | REFERENCES | False |
| auth | refresh_tokens | dashboard_user | SELECT | False |
| auth | refresh_tokens | dashboard_user | TRIGGER | False |
| auth | refresh_tokens | dashboard_user | TRUNCATE | False |
| auth | refresh_tokens | dashboard_user | UPDATE | False |
| auth | refresh_tokens | postgres | DELETE | False |
| auth | refresh_tokens | postgres | INSERT | False |
| auth | refresh_tokens | postgres | MAINTAIN | False |
| auth | refresh_tokens | postgres | REFERENCES | False |
| auth | refresh_tokens | postgres | SELECT | True |
| auth | refresh_tokens | postgres | TRIGGER | False |
| auth | refresh_tokens | postgres | TRUNCATE | False |
| auth | refresh_tokens | postgres | UPDATE | False |
| auth | refresh_tokens | supabase_auth_admin | DELETE | False |
| auth | refresh_tokens | supabase_auth_admin | INSERT | False |
| auth | refresh_tokens | supabase_auth_admin | MAINTAIN | False |
| auth | refresh_tokens | supabase_auth_admin | REFERENCES | False |
| auth | refresh_tokens | supabase_auth_admin | SELECT | False |
| auth | refresh_tokens | supabase_auth_admin | TRIGGER | False |
| auth | refresh_tokens | supabase_auth_admin | TRUNCATE | False |
| auth | refresh_tokens | supabase_auth_admin | UPDATE | False |
| auth | refresh_tokens_id_seq | dashboard_user | SELECT | False |
| auth | refresh_tokens_id_seq | dashboard_user | UPDATE | False |
| auth | refresh_tokens_id_seq | dashboard_user | USAGE | False |
| auth | refresh_tokens_id_seq | postgres | SELECT | False |
| auth | refresh_tokens_id_seq | postgres | UPDATE | False |
| auth | refresh_tokens_id_seq | postgres | USAGE | False |
| auth | refresh_tokens_id_seq | supabase_auth_admin | SELECT | False |
| auth | refresh_tokens_id_seq | supabase_auth_admin | UPDATE | False |
| auth | refresh_tokens_id_seq | supabase_auth_admin | USAGE | False |
| auth | saml_providers | dashboard_user | DELETE | False |
| auth | saml_providers | dashboard_user | INSERT | False |
| auth | saml_providers | dashboard_user | MAINTAIN | False |
| auth | saml_providers | dashboard_user | REFERENCES | False |
| auth | saml_providers | dashboard_user | SELECT | False |
| auth | saml_providers | dashboard_user | TRIGGER | False |
| auth | saml_providers | dashboard_user | TRUNCATE | False |
| auth | saml_providers | dashboard_user | UPDATE | False |
| auth | saml_providers | postgres | DELETE | False |
| auth | saml_providers | postgres | INSERT | False |
| auth | saml_providers | postgres | MAINTAIN | False |
| auth | saml_providers | postgres | REFERENCES | False |
| auth | saml_providers | postgres | SELECT | True |
| auth | saml_providers | postgres | TRIGGER | False |
| auth | saml_providers | postgres | TRUNCATE | False |
| auth | saml_providers | postgres | UPDATE | False |
| auth | saml_providers | supabase_auth_admin | DELETE | False |
| auth | saml_providers | supabase_auth_admin | INSERT | False |
| auth | saml_providers | supabase_auth_admin | MAINTAIN | False |
| auth | saml_providers | supabase_auth_admin | REFERENCES | False |
| auth | saml_providers | supabase_auth_admin | SELECT | False |
| auth | saml_providers | supabase_auth_admin | TRIGGER | False |
| auth | saml_providers | supabase_auth_admin | TRUNCATE | False |
| auth | saml_providers | supabase_auth_admin | UPDATE | False |
| auth | saml_relay_states | dashboard_user | DELETE | False |
| auth | saml_relay_states | dashboard_user | INSERT | False |
| auth | saml_relay_states | dashboard_user | MAINTAIN | False |
| auth | saml_relay_states | dashboard_user | REFERENCES | False |
| auth | saml_relay_states | dashboard_user | SELECT | False |
| auth | saml_relay_states | dashboard_user | TRIGGER | False |
| auth | saml_relay_states | dashboard_user | TRUNCATE | False |
| auth | saml_relay_states | dashboard_user | UPDATE | False |
| auth | saml_relay_states | postgres | DELETE | False |
| auth | saml_relay_states | postgres | INSERT | False |
| auth | saml_relay_states | postgres | MAINTAIN | False |
| auth | saml_relay_states | postgres | REFERENCES | False |
| auth | saml_relay_states | postgres | SELECT | True |
| auth | saml_relay_states | postgres | TRIGGER | False |
| auth | saml_relay_states | postgres | TRUNCATE | False |
| auth | saml_relay_states | postgres | UPDATE | False |
| auth | saml_relay_states | supabase_auth_admin | DELETE | False |
| auth | saml_relay_states | supabase_auth_admin | INSERT | False |
| auth | saml_relay_states | supabase_auth_admin | MAINTAIN | False |
| auth | saml_relay_states | supabase_auth_admin | REFERENCES | False |
| auth | saml_relay_states | supabase_auth_admin | SELECT | False |
| auth | saml_relay_states | supabase_auth_admin | TRIGGER | False |
| auth | saml_relay_states | supabase_auth_admin | TRUNCATE | False |
| auth | saml_relay_states | supabase_auth_admin | UPDATE | False |
| auth | schema_migrations | postgres | SELECT | True |
| auth | schema_migrations | supabase_auth_admin | DELETE | False |
| auth | schema_migrations | supabase_auth_admin | INSERT | False |
| auth | schema_migrations | supabase_auth_admin | MAINTAIN | False |
| auth | schema_migrations | supabase_auth_admin | REFERENCES | False |
| auth | schema_migrations | supabase_auth_admin | SELECT | False |
| auth | schema_migrations | supabase_auth_admin | TRIGGER | False |
| auth | schema_migrations | supabase_auth_admin | TRUNCATE | False |
| auth | schema_migrations | supabase_auth_admin | UPDATE | False |
| auth | scim_tokens | dashboard_user | DELETE | False |
| auth | scim_tokens | dashboard_user | INSERT | False |
| auth | scim_tokens | dashboard_user | MAINTAIN | False |
| auth | scim_tokens | dashboard_user | REFERENCES | False |
| auth | scim_tokens | dashboard_user | SELECT | False |
| auth | scim_tokens | dashboard_user | TRIGGER | False |
| auth | scim_tokens | dashboard_user | TRUNCATE | False |
| auth | scim_tokens | dashboard_user | UPDATE | False |
| auth | scim_tokens | postgres | DELETE | False |
| auth | scim_tokens | postgres | INSERT | False |
| auth | scim_tokens | postgres | MAINTAIN | False |
| auth | scim_tokens | postgres | REFERENCES | False |
| auth | scim_tokens | postgres | SELECT | False |
| auth | scim_tokens | postgres | TRIGGER | False |
| auth | scim_tokens | postgres | TRUNCATE | False |
| auth | scim_tokens | postgres | UPDATE | False |
| auth | scim_tokens | supabase_auth_admin | DELETE | False |
| auth | scim_tokens | supabase_auth_admin | INSERT | False |
| auth | scim_tokens | supabase_auth_admin | MAINTAIN | False |
| auth | scim_tokens | supabase_auth_admin | REFERENCES | False |
| auth | scim_tokens | supabase_auth_admin | SELECT | False |
| auth | scim_tokens | supabase_auth_admin | TRIGGER | False |
| auth | scim_tokens | supabase_auth_admin | TRUNCATE | False |
| auth | scim_tokens | supabase_auth_admin | UPDATE | False |
| auth | scim_users | dashboard_user | DELETE | False |
| auth | scim_users | dashboard_user | INSERT | False |
| auth | scim_users | dashboard_user | MAINTAIN | False |
| auth | scim_users | dashboard_user | REFERENCES | False |
| auth | scim_users | dashboard_user | SELECT | False |
| auth | scim_users | dashboard_user | TRIGGER | False |
| auth | scim_users | dashboard_user | TRUNCATE | False |
| auth | scim_users | dashboard_user | UPDATE | False |
| auth | scim_users | postgres | DELETE | False |
| auth | scim_users | postgres | INSERT | False |
| auth | scim_users | postgres | MAINTAIN | False |
| auth | scim_users | postgres | REFERENCES | False |
| auth | scim_users | postgres | SELECT | False |
| auth | scim_users | postgres | TRIGGER | False |
| auth | scim_users | postgres | TRUNCATE | False |
| auth | scim_users | postgres | UPDATE | False |
| auth | scim_users | supabase_auth_admin | DELETE | False |
| auth | scim_users | supabase_auth_admin | INSERT | False |
| auth | scim_users | supabase_auth_admin | MAINTAIN | False |
| auth | scim_users | supabase_auth_admin | REFERENCES | False |
| auth | scim_users | supabase_auth_admin | SELECT | False |
| auth | scim_users | supabase_auth_admin | TRIGGER | False |
| auth | scim_users | supabase_auth_admin | TRUNCATE | False |
| auth | scim_users | supabase_auth_admin | UPDATE | False |
| auth | sessions | dashboard_user | DELETE | False |
| auth | sessions | dashboard_user | INSERT | False |
| auth | sessions | dashboard_user | MAINTAIN | False |
| auth | sessions | dashboard_user | REFERENCES | False |
| auth | sessions | dashboard_user | SELECT | False |
| auth | sessions | dashboard_user | TRIGGER | False |
| auth | sessions | dashboard_user | TRUNCATE | False |
| auth | sessions | dashboard_user | UPDATE | False |
| auth | sessions | postgres | DELETE | False |
| auth | sessions | postgres | INSERT | False |
| auth | sessions | postgres | MAINTAIN | False |
| auth | sessions | postgres | REFERENCES | False |
| auth | sessions | postgres | SELECT | True |
| auth | sessions | postgres | TRIGGER | False |
| auth | sessions | postgres | TRUNCATE | False |
| auth | sessions | postgres | UPDATE | False |
| auth | sessions | supabase_auth_admin | DELETE | False |
| auth | sessions | supabase_auth_admin | INSERT | False |
| auth | sessions | supabase_auth_admin | MAINTAIN | False |
| auth | sessions | supabase_auth_admin | REFERENCES | False |
| auth | sessions | supabase_auth_admin | SELECT | False |
| auth | sessions | supabase_auth_admin | TRIGGER | False |
| auth | sessions | supabase_auth_admin | TRUNCATE | False |
| auth | sessions | supabase_auth_admin | UPDATE | False |
| auth | sso_domains | dashboard_user | DELETE | False |
| auth | sso_domains | dashboard_user | INSERT | False |
| auth | sso_domains | dashboard_user | MAINTAIN | False |
| auth | sso_domains | dashboard_user | REFERENCES | False |
| auth | sso_domains | dashboard_user | SELECT | False |
| auth | sso_domains | dashboard_user | TRIGGER | False |
| auth | sso_domains | dashboard_user | TRUNCATE | False |
| auth | sso_domains | dashboard_user | UPDATE | False |
| auth | sso_domains | postgres | DELETE | False |
| auth | sso_domains | postgres | INSERT | False |
| auth | sso_domains | postgres | MAINTAIN | False |
| auth | sso_domains | postgres | REFERENCES | False |
| auth | sso_domains | postgres | SELECT | True |
| auth | sso_domains | postgres | TRIGGER | False |
| auth | sso_domains | postgres | TRUNCATE | False |
| auth | sso_domains | postgres | UPDATE | False |
| auth | sso_domains | supabase_auth_admin | DELETE | False |
| auth | sso_domains | supabase_auth_admin | INSERT | False |
| auth | sso_domains | supabase_auth_admin | MAINTAIN | False |
| auth | sso_domains | supabase_auth_admin | REFERENCES | False |
| auth | sso_domains | supabase_auth_admin | SELECT | False |
| auth | sso_domains | supabase_auth_admin | TRIGGER | False |
| auth | sso_domains | supabase_auth_admin | TRUNCATE | False |
| auth | sso_domains | supabase_auth_admin | UPDATE | False |
| auth | sso_providers | dashboard_user | DELETE | False |
| auth | sso_providers | dashboard_user | INSERT | False |
| auth | sso_providers | dashboard_user | MAINTAIN | False |
| auth | sso_providers | dashboard_user | REFERENCES | False |
| auth | sso_providers | dashboard_user | SELECT | False |
| auth | sso_providers | dashboard_user | TRIGGER | False |
| auth | sso_providers | dashboard_user | TRUNCATE | False |
| auth | sso_providers | dashboard_user | UPDATE | False |
| auth | sso_providers | postgres | DELETE | False |
| auth | sso_providers | postgres | INSERT | False |
| auth | sso_providers | postgres | MAINTAIN | False |
| auth | sso_providers | postgres | REFERENCES | False |
| auth | sso_providers | postgres | SELECT | True |
| auth | sso_providers | postgres | TRIGGER | False |
| auth | sso_providers | postgres | TRUNCATE | False |
| auth | sso_providers | postgres | UPDATE | False |
| auth | sso_providers | supabase_auth_admin | DELETE | False |
| auth | sso_providers | supabase_auth_admin | INSERT | False |
| auth | sso_providers | supabase_auth_admin | MAINTAIN | False |
| auth | sso_providers | supabase_auth_admin | REFERENCES | False |
| auth | sso_providers | supabase_auth_admin | SELECT | False |
| auth | sso_providers | supabase_auth_admin | TRIGGER | False |
| auth | sso_providers | supabase_auth_admin | TRUNCATE | False |
| auth | sso_providers | supabase_auth_admin | UPDATE | False |
| auth | users | dashboard_user | DELETE | False |
| auth | users | dashboard_user | INSERT | False |
| auth | users | dashboard_user | MAINTAIN | False |
| auth | users | dashboard_user | REFERENCES | False |
| auth | users | dashboard_user | SELECT | False |
| auth | users | dashboard_user | TRIGGER | False |
| auth | users | dashboard_user | TRUNCATE | False |
| auth | users | dashboard_user | UPDATE | False |
| auth | users | postgres | DELETE | False |
| auth | users | postgres | INSERT | False |
| auth | users | postgres | MAINTAIN | False |
| auth | users | postgres | REFERENCES | False |
| auth | users | postgres | SELECT | True |
| auth | users | postgres | TRIGGER | False |
| auth | users | postgres | TRUNCATE | False |
| auth | users | postgres | UPDATE | False |
| auth | users | supabase_auth_admin | DELETE | False |
| auth | users | supabase_auth_admin | INSERT | False |
| auth | users | supabase_auth_admin | MAINTAIN | False |
| auth | users | supabase_auth_admin | REFERENCES | False |
| auth | users | supabase_auth_admin | SELECT | False |
| auth | users | supabase_auth_admin | TRIGGER | False |
| auth | users | supabase_auth_admin | TRUNCATE | False |
| auth | users | supabase_auth_admin | UPDATE | False |
| auth | webauthn_challenges | dashboard_user | DELETE | False |
| auth | webauthn_challenges | dashboard_user | INSERT | False |
| auth | webauthn_challenges | dashboard_user | MAINTAIN | False |
| auth | webauthn_challenges | dashboard_user | REFERENCES | False |
| auth | webauthn_challenges | dashboard_user | SELECT | False |
| auth | webauthn_challenges | dashboard_user | TRIGGER | False |
| auth | webauthn_challenges | dashboard_user | TRUNCATE | False |
| auth | webauthn_challenges | dashboard_user | UPDATE | False |
| auth | webauthn_challenges | postgres | DELETE | False |
| auth | webauthn_challenges | postgres | INSERT | False |
| auth | webauthn_challenges | postgres | MAINTAIN | False |
| auth | webauthn_challenges | postgres | REFERENCES | False |
| auth | webauthn_challenges | postgres | SELECT | False |
| auth | webauthn_challenges | postgres | TRIGGER | False |
| auth | webauthn_challenges | postgres | TRUNCATE | False |
| auth | webauthn_challenges | postgres | UPDATE | False |
| auth | webauthn_challenges | supabase_auth_admin | DELETE | False |
| auth | webauthn_challenges | supabase_auth_admin | INSERT | False |
| auth | webauthn_challenges | supabase_auth_admin | MAINTAIN | False |
| auth | webauthn_challenges | supabase_auth_admin | REFERENCES | False |
| auth | webauthn_challenges | supabase_auth_admin | SELECT | False |
| auth | webauthn_challenges | supabase_auth_admin | TRIGGER | False |
| auth | webauthn_challenges | supabase_auth_admin | TRUNCATE | False |
| auth | webauthn_challenges | supabase_auth_admin | UPDATE | False |
| auth | webauthn_credentials | dashboard_user | DELETE | False |
| auth | webauthn_credentials | dashboard_user | INSERT | False |
| auth | webauthn_credentials | dashboard_user | MAINTAIN | False |
| auth | webauthn_credentials | dashboard_user | REFERENCES | False |
| auth | webauthn_credentials | dashboard_user | SELECT | False |
| auth | webauthn_credentials | dashboard_user | TRIGGER | False |
| auth | webauthn_credentials | dashboard_user | TRUNCATE | False |
| auth | webauthn_credentials | dashboard_user | UPDATE | False |
| auth | webauthn_credentials | postgres | DELETE | False |
| auth | webauthn_credentials | postgres | INSERT | False |
| auth | webauthn_credentials | postgres | MAINTAIN | False |
| auth | webauthn_credentials | postgres | REFERENCES | False |
| auth | webauthn_credentials | postgres | SELECT | False |
| auth | webauthn_credentials | postgres | TRIGGER | False |
| auth | webauthn_credentials | postgres | TRUNCATE | False |
| auth | webauthn_credentials | postgres | UPDATE | False |
| auth | webauthn_credentials | supabase_auth_admin | DELETE | False |
| auth | webauthn_credentials | supabase_auth_admin | INSERT | False |
| auth | webauthn_credentials | supabase_auth_admin | MAINTAIN | False |
| auth | webauthn_credentials | supabase_auth_admin | REFERENCES | False |
| auth | webauthn_credentials | supabase_auth_admin | SELECT | False |
| auth | webauthn_credentials | supabase_auth_admin | TRIGGER | False |
| auth | webauthn_credentials | supabase_auth_admin | TRUNCATE | False |
| auth | webauthn_credentials | supabase_auth_admin | UPDATE | False |
| extensions | pg_stat_statements | PUBLIC | SELECT | False |
| extensions | pg_stat_statements | dashboard_user | DELETE | False |
| extensions | pg_stat_statements | dashboard_user | INSERT | False |
| extensions | pg_stat_statements | dashboard_user | MAINTAIN | False |
| extensions | pg_stat_statements | dashboard_user | REFERENCES | False |
| extensions | pg_stat_statements | dashboard_user | SELECT | False |
| extensions | pg_stat_statements | dashboard_user | TRIGGER | False |
| extensions | pg_stat_statements | dashboard_user | TRUNCATE | False |
| extensions | pg_stat_statements | dashboard_user | UPDATE | False |
| extensions | pg_stat_statements | postgres | DELETE | True |
| extensions | pg_stat_statements | postgres | INSERT | True |
| extensions | pg_stat_statements | postgres | MAINTAIN | True |
| extensions | pg_stat_statements | postgres | REFERENCES | True |
| extensions | pg_stat_statements | postgres | SELECT | True |
| extensions | pg_stat_statements | postgres | TRIGGER | True |
| extensions | pg_stat_statements | postgres | TRUNCATE | True |
| extensions | pg_stat_statements | postgres | UPDATE | True |
| extensions | pg_stat_statements_info | PUBLIC | SELECT | False |
| extensions | pg_stat_statements_info | dashboard_user | DELETE | False |
| extensions | pg_stat_statements_info | dashboard_user | INSERT | False |
| extensions | pg_stat_statements_info | dashboard_user | MAINTAIN | False |
| extensions | pg_stat_statements_info | dashboard_user | REFERENCES | False |
| extensions | pg_stat_statements_info | dashboard_user | SELECT | False |
| extensions | pg_stat_statements_info | dashboard_user | TRIGGER | False |
| extensions | pg_stat_statements_info | dashboard_user | TRUNCATE | False |
| extensions | pg_stat_statements_info | dashboard_user | UPDATE | False |
| extensions | pg_stat_statements_info | postgres | DELETE | True |
| extensions | pg_stat_statements_info | postgres | INSERT | True |
| extensions | pg_stat_statements_info | postgres | MAINTAIN | True |
| extensions | pg_stat_statements_info | postgres | REFERENCES | True |
| extensions | pg_stat_statements_info | postgres | SELECT | True |
| extensions | pg_stat_statements_info | postgres | TRIGGER | True |
| extensions | pg_stat_statements_info | postgres | TRUNCATE | True |
| extensions | pg_stat_statements_info | postgres | UPDATE | True |
| public | migrations | anon | DELETE | False |
| public | migrations | anon | INSERT | False |
| public | migrations | anon | MAINTAIN | False |
| public | migrations | anon | REFERENCES | False |
| public | migrations | anon | SELECT | False |
| public | migrations | anon | TRIGGER | False |
| public | migrations | anon | TRUNCATE | False |
| public | migrations | anon | UPDATE | False |
| public | migrations | authenticated | DELETE | False |
| public | migrations | authenticated | INSERT | False |
| public | migrations | authenticated | MAINTAIN | False |
| public | migrations | authenticated | REFERENCES | False |
| public | migrations | authenticated | SELECT | False |
| public | migrations | authenticated | TRIGGER | False |
| public | migrations | authenticated | TRUNCATE | False |
| public | migrations | authenticated | UPDATE | False |
| public | migrations | postgres | DELETE | False |
| public | migrations | postgres | INSERT | False |
| public | migrations | postgres | MAINTAIN | False |
| public | migrations | postgres | REFERENCES | False |
| public | migrations | postgres | SELECT | False |
| public | migrations | postgres | TRIGGER | False |
| public | migrations | postgres | TRUNCATE | False |
| public | migrations | postgres | UPDATE | False |
| public | migrations | service_role | DELETE | False |
| public | migrations | service_role | INSERT | False |
| public | migrations | service_role | MAINTAIN | False |
| public | migrations | service_role | REFERENCES | False |
| public | migrations | service_role | SELECT | False |
| public | migrations | service_role | TRIGGER | False |
| public | migrations | service_role | TRUNCATE | False |
| public | migrations | service_role | UPDATE | False |
| public | migrations_id_seq | anon | SELECT | False |
| public | migrations_id_seq | anon | UPDATE | False |
| public | migrations_id_seq | anon | USAGE | False |
| public | migrations_id_seq | authenticated | SELECT | False |
| public | migrations_id_seq | authenticated | UPDATE | False |
| public | migrations_id_seq | authenticated | USAGE | False |
| public | migrations_id_seq | postgres | SELECT | False |
| public | migrations_id_seq | postgres | UPDATE | False |
| public | migrations_id_seq | postgres | USAGE | False |
| public | migrations_id_seq | service_role | SELECT | False |
| public | migrations_id_seq | service_role | UPDATE | False |
| public | migrations_id_seq | service_role | USAGE | False |
| realtime | messages | anon | INSERT | False |
| realtime | messages | anon | SELECT | False |
| realtime | messages | anon | UPDATE | False |
| realtime | messages | authenticated | INSERT | False |
| realtime | messages | authenticated | SELECT | False |
| realtime | messages | authenticated | UPDATE | False |
| realtime | messages | dashboard_user | DELETE | False |
| realtime | messages | dashboard_user | INSERT | False |
| realtime | messages | dashboard_user | MAINTAIN | False |
| realtime | messages | dashboard_user | REFERENCES | False |
| realtime | messages | dashboard_user | SELECT | False |
| realtime | messages | dashboard_user | TRIGGER | False |
| realtime | messages | dashboard_user | TRUNCATE | False |
| realtime | messages | dashboard_user | UPDATE | False |
| realtime | messages | postgres | DELETE | False |
| realtime | messages | postgres | INSERT | True |
| realtime | messages | postgres | MAINTAIN | False |
| realtime | messages | postgres | REFERENCES | False |
| realtime | messages | postgres | SELECT | True |
| realtime | messages | postgres | TRIGGER | False |
| realtime | messages | postgres | TRUNCATE | False |
| realtime | messages | postgres | UPDATE | False |
| realtime | messages | service_role | INSERT | False |
| realtime | messages | service_role | SELECT | False |
| realtime | messages | service_role | UPDATE | False |
| realtime | messages | supabase_realtime_admin | DELETE | False |
| realtime | messages | supabase_realtime_admin | INSERT | False |
| realtime | messages | supabase_realtime_admin | MAINTAIN | False |
| realtime | messages | supabase_realtime_admin | REFERENCES | False |
| realtime | messages | supabase_realtime_admin | SELECT | False |
| realtime | messages | supabase_realtime_admin | TRIGGER | False |
| realtime | messages | supabase_realtime_admin | TRUNCATE | False |
| realtime | messages | supabase_realtime_admin | UPDATE | False |
| realtime | schema_migrations | supabase_admin | DELETE | False |
| realtime | schema_migrations | supabase_admin | INSERT | False |
| realtime | schema_migrations | supabase_admin | MAINTAIN | False |
| realtime | schema_migrations | supabase_admin | REFERENCES | False |
| realtime | schema_migrations | supabase_admin | SELECT | False |
| realtime | schema_migrations | supabase_admin | TRIGGER | False |
| realtime | schema_migrations | supabase_admin | TRUNCATE | False |
| realtime | schema_migrations | supabase_admin | UPDATE | False |
| realtime | subscription | anon | SELECT | False |
| realtime | subscription | authenticated | SELECT | False |
| realtime | subscription | dashboard_user | DELETE | False |
| realtime | subscription | dashboard_user | INSERT | False |
| realtime | subscription | dashboard_user | MAINTAIN | False |
| realtime | subscription | dashboard_user | REFERENCES | False |
| realtime | subscription | dashboard_user | SELECT | False |
| realtime | subscription | dashboard_user | TRIGGER | False |
| realtime | subscription | dashboard_user | TRUNCATE | False |
| realtime | subscription | dashboard_user | UPDATE | False |
| realtime | subscription | postgres | DELETE | False |
| realtime | subscription | postgres | INSERT | False |
| realtime | subscription | postgres | MAINTAIN | False |
| realtime | subscription | postgres | REFERENCES | False |
| realtime | subscription | postgres | SELECT | False |
| realtime | subscription | postgres | TRIGGER | False |
| realtime | subscription | postgres | TRUNCATE | False |
| realtime | subscription | postgres | UPDATE | False |
| realtime | subscription | service_role | SELECT | False |
| realtime | subscription | supabase_realtime_admin | DELETE | False |
| realtime | subscription | supabase_realtime_admin | INSERT | False |
| realtime | subscription | supabase_realtime_admin | MAINTAIN | False |
| realtime | subscription | supabase_realtime_admin | REFERENCES | False |
| realtime | subscription | supabase_realtime_admin | SELECT | False |
| realtime | subscription | supabase_realtime_admin | TRIGGER | False |
| realtime | subscription | supabase_realtime_admin | TRUNCATE | False |
| realtime | subscription | supabase_realtime_admin | UPDATE | False |
| realtime | subscription_id_seq | anon | USAGE | False |
| realtime | subscription_id_seq | authenticated | USAGE | False |
| realtime | subscription_id_seq | dashboard_user | SELECT | False |
| realtime | subscription_id_seq | dashboard_user | UPDATE | False |
| realtime | subscription_id_seq | dashboard_user | USAGE | False |
| realtime | subscription_id_seq | postgres | SELECT | False |
| realtime | subscription_id_seq | postgres | UPDATE | False |
| realtime | subscription_id_seq | postgres | USAGE | False |
| realtime | subscription_id_seq | service_role | USAGE | False |
| realtime | subscription_id_seq | supabase_realtime_admin | SELECT | False |
| realtime | subscription_id_seq | supabase_realtime_admin | UPDATE | False |
| realtime | subscription_id_seq | supabase_realtime_admin | USAGE | False |
| storage | bucket_lifecycle_states | postgres | SELECT | False |
| storage | bucket_lifecycle_states | service_role | DELETE | False |
| storage | bucket_lifecycle_states | service_role | INSERT | False |
| storage | bucket_lifecycle_states | service_role | MAINTAIN | False |
| storage | bucket_lifecycle_states | service_role | REFERENCES | False |
| storage | bucket_lifecycle_states | service_role | SELECT | False |
| storage | bucket_lifecycle_states | service_role | TRIGGER | False |
| storage | bucket_lifecycle_states | service_role | TRUNCATE | False |
| storage | bucket_lifecycle_states | service_role | UPDATE | False |
| storage | bucket_lifecycle_states | supabase_storage_admin | DELETE | False |
| storage | bucket_lifecycle_states | supabase_storage_admin | INSERT | False |
| storage | bucket_lifecycle_states | supabase_storage_admin | MAINTAIN | False |
| storage | bucket_lifecycle_states | supabase_storage_admin | REFERENCES | False |
| storage | bucket_lifecycle_states | supabase_storage_admin | SELECT | False |
| storage | bucket_lifecycle_states | supabase_storage_admin | TRIGGER | False |
| storage | bucket_lifecycle_states | supabase_storage_admin | TRUNCATE | False |
| storage | bucket_lifecycle_states | supabase_storage_admin | UPDATE | False |
| storage | buckets | anon | DELETE | False |
| storage | buckets | anon | INSERT | False |
| storage | buckets | anon | SELECT | False |
| storage | buckets | anon | UPDATE | False |
| storage | buckets | authenticated | DELETE | False |
| storage | buckets | authenticated | INSERT | False |
| storage | buckets | authenticated | SELECT | False |
| storage | buckets | authenticated | UPDATE | False |
| storage | buckets | postgres | DELETE | True |
| storage | buckets | postgres | INSERT | True |
| storage | buckets | postgres | MAINTAIN | True |
| storage | buckets | postgres | REFERENCES | True |
| storage | buckets | postgres | SELECT | True |
| storage | buckets | postgres | TRIGGER | True |
| storage | buckets | postgres | TRUNCATE | True |
| storage | buckets | postgres | UPDATE | True |
| storage | buckets | service_role | DELETE | False |
| storage | buckets | service_role | INSERT | False |
| storage | buckets | service_role | MAINTAIN | False |
| storage | buckets | service_role | REFERENCES | False |
| storage | buckets | service_role | SELECT | False |
| storage | buckets | service_role | TRIGGER | False |
| storage | buckets | service_role | TRUNCATE | False |
| storage | buckets | service_role | UPDATE | False |
| storage | buckets | supabase_storage_admin | DELETE | True |
| storage | buckets | supabase_storage_admin | INSERT | True |
| storage | buckets | supabase_storage_admin | MAINTAIN | True |
| storage | buckets | supabase_storage_admin | REFERENCES | True |
| storage | buckets | supabase_storage_admin | SELECT | True |
| storage | buckets | supabase_storage_admin | TRIGGER | True |
| storage | buckets | supabase_storage_admin | TRUNCATE | True |
| storage | buckets | supabase_storage_admin | UPDATE | True |
| storage | buckets_analytics | anon | DELETE | False |
| storage | buckets_analytics | anon | INSERT | False |
| storage | buckets_analytics | anon | SELECT | False |
| storage | buckets_analytics | anon | UPDATE | False |
| storage | buckets_analytics | authenticated | DELETE | False |
| storage | buckets_analytics | authenticated | INSERT | False |
| storage | buckets_analytics | authenticated | SELECT | False |
| storage | buckets_analytics | authenticated | UPDATE | False |
| storage | buckets_analytics | service_role | DELETE | False |
| storage | buckets_analytics | service_role | INSERT | False |
| storage | buckets_analytics | service_role | MAINTAIN | False |
| storage | buckets_analytics | service_role | REFERENCES | False |
| storage | buckets_analytics | service_role | SELECT | False |
| storage | buckets_analytics | service_role | TRIGGER | False |
| storage | buckets_analytics | service_role | TRUNCATE | False |
| storage | buckets_analytics | service_role | UPDATE | False |
| storage | buckets_analytics | supabase_storage_admin | DELETE | False |
| storage | buckets_analytics | supabase_storage_admin | INSERT | False |
| storage | buckets_analytics | supabase_storage_admin | MAINTAIN | False |
| storage | buckets_analytics | supabase_storage_admin | REFERENCES | False |
| storage | buckets_analytics | supabase_storage_admin | SELECT | False |
| storage | buckets_analytics | supabase_storage_admin | TRIGGER | False |
| storage | buckets_analytics | supabase_storage_admin | TRUNCATE | False |
| storage | buckets_analytics | supabase_storage_admin | UPDATE | False |
| storage | buckets_vectors | anon | SELECT | False |
| storage | buckets_vectors | authenticated | SELECT | False |
| storage | buckets_vectors | service_role | SELECT | False |
| storage | buckets_vectors | supabase_storage_admin | DELETE | False |
| storage | buckets_vectors | supabase_storage_admin | INSERT | False |
| storage | buckets_vectors | supabase_storage_admin | MAINTAIN | False |
| storage | buckets_vectors | supabase_storage_admin | REFERENCES | False |
| storage | buckets_vectors | supabase_storage_admin | SELECT | False |
| storage | buckets_vectors | supabase_storage_admin | TRIGGER | False |
| storage | buckets_vectors | supabase_storage_admin | TRUNCATE | False |
| storage | buckets_vectors | supabase_storage_admin | UPDATE | False |
| storage | lifecycle_abandoned_artifacts | postgres | SELECT | False |
| storage | lifecycle_abandoned_artifacts | service_role | DELETE | False |
| storage | lifecycle_abandoned_artifacts | service_role | INSERT | False |
| storage | lifecycle_abandoned_artifacts | service_role | MAINTAIN | False |
| storage | lifecycle_abandoned_artifacts | service_role | REFERENCES | False |
| storage | lifecycle_abandoned_artifacts | service_role | SELECT | False |
| storage | lifecycle_abandoned_artifacts | service_role | TRIGGER | False |
| storage | lifecycle_abandoned_artifacts | service_role | TRUNCATE | False |
| storage | lifecycle_abandoned_artifacts | service_role | UPDATE | False |
| storage | lifecycle_abandoned_artifacts | supabase_storage_admin | DELETE | False |
| storage | lifecycle_abandoned_artifacts | supabase_storage_admin | INSERT | False |
| storage | lifecycle_abandoned_artifacts | supabase_storage_admin | MAINTAIN | False |
| storage | lifecycle_abandoned_artifacts | supabase_storage_admin | REFERENCES | False |
| storage | lifecycle_abandoned_artifacts | supabase_storage_admin | SELECT | False |
| storage | lifecycle_abandoned_artifacts | supabase_storage_admin | TRIGGER | False |
| storage | lifecycle_abandoned_artifacts | supabase_storage_admin | TRUNCATE | False |
| storage | lifecycle_abandoned_artifacts | supabase_storage_admin | UPDATE | False |
| storage | migrations | supabase_storage_admin | DELETE | False |
| storage | migrations | supabase_storage_admin | INSERT | False |
| storage | migrations | supabase_storage_admin | MAINTAIN | False |
| storage | migrations | supabase_storage_admin | REFERENCES | False |
| storage | migrations | supabase_storage_admin | SELECT | False |
| storage | migrations | supabase_storage_admin | TRIGGER | False |
| storage | migrations | supabase_storage_admin | TRUNCATE | False |
| storage | migrations | supabase_storage_admin | UPDATE | False |
| storage | objects | anon | DELETE | False |
| storage | objects | anon | INSERT | False |
| storage | objects | anon | SELECT | False |
| storage | objects | anon | UPDATE | False |
| storage | objects | authenticated | DELETE | False |
| storage | objects | authenticated | INSERT | False |
| storage | objects | authenticated | SELECT | False |
| storage | objects | authenticated | UPDATE | False |
| storage | objects | postgres | DELETE | True |
| storage | objects | postgres | INSERT | True |
| storage | objects | postgres | MAINTAIN | True |
| storage | objects | postgres | REFERENCES | True |
| storage | objects | postgres | SELECT | True |
| storage | objects | postgres | TRIGGER | True |
| storage | objects | postgres | TRUNCATE | True |
| storage | objects | postgres | UPDATE | True |
| storage | objects | service_role | DELETE | False |
| storage | objects | service_role | INSERT | False |
| storage | objects | service_role | MAINTAIN | False |
| storage | objects | service_role | REFERENCES | False |
| storage | objects | service_role | SELECT | False |
| storage | objects | service_role | TRIGGER | False |
| storage | objects | service_role | TRUNCATE | False |
| storage | objects | service_role | UPDATE | False |
| storage | objects | supabase_storage_admin | DELETE | True |
| storage | objects | supabase_storage_admin | INSERT | True |
| storage | objects | supabase_storage_admin | MAINTAIN | True |
| storage | objects | supabase_storage_admin | REFERENCES | True |
| storage | objects | supabase_storage_admin | SELECT | True |
| storage | objects | supabase_storage_admin | TRIGGER | True |
| storage | objects | supabase_storage_admin | TRUNCATE | True |
| storage | objects | supabase_storage_admin | UPDATE | True |
| storage | s3_multipart_uploads | anon | SELECT | False |
| storage | s3_multipart_uploads | authenticated | SELECT | False |
| storage | s3_multipart_uploads | service_role | DELETE | False |
| storage | s3_multipart_uploads | service_role | INSERT | False |
| storage | s3_multipart_uploads | service_role | MAINTAIN | False |
| storage | s3_multipart_uploads | service_role | REFERENCES | False |
| storage | s3_multipart_uploads | service_role | SELECT | False |
| storage | s3_multipart_uploads | service_role | TRIGGER | False |
| storage | s3_multipart_uploads | service_role | TRUNCATE | False |
| storage | s3_multipart_uploads | service_role | UPDATE | False |
| storage | s3_multipart_uploads | supabase_storage_admin | DELETE | False |
| storage | s3_multipart_uploads | supabase_storage_admin | INSERT | False |
| storage | s3_multipart_uploads | supabase_storage_admin | MAINTAIN | False |
| storage | s3_multipart_uploads | supabase_storage_admin | REFERENCES | False |
| storage | s3_multipart_uploads | supabase_storage_admin | SELECT | False |
| storage | s3_multipart_uploads | supabase_storage_admin | TRIGGER | False |
| storage | s3_multipart_uploads | supabase_storage_admin | TRUNCATE | False |
| storage | s3_multipart_uploads | supabase_storage_admin | UPDATE | False |
| storage | s3_multipart_uploads_parts | anon | SELECT | False |
| storage | s3_multipart_uploads_parts | authenticated | SELECT | False |
| storage | s3_multipart_uploads_parts | service_role | DELETE | False |
| storage | s3_multipart_uploads_parts | service_role | INSERT | False |
| storage | s3_multipart_uploads_parts | service_role | MAINTAIN | False |
| storage | s3_multipart_uploads_parts | service_role | REFERENCES | False |
| storage | s3_multipart_uploads_parts | service_role | SELECT | False |
| storage | s3_multipart_uploads_parts | service_role | TRIGGER | False |
| storage | s3_multipart_uploads_parts | service_role | TRUNCATE | False |
| storage | s3_multipart_uploads_parts | service_role | UPDATE | False |
| storage | s3_multipart_uploads_parts | supabase_storage_admin | DELETE | False |
| storage | s3_multipart_uploads_parts | supabase_storage_admin | INSERT | False |
| storage | s3_multipart_uploads_parts | supabase_storage_admin | MAINTAIN | False |
| storage | s3_multipart_uploads_parts | supabase_storage_admin | REFERENCES | False |
| storage | s3_multipart_uploads_parts | supabase_storage_admin | SELECT | False |
| storage | s3_multipart_uploads_parts | supabase_storage_admin | TRIGGER | False |
| storage | s3_multipart_uploads_parts | supabase_storage_admin | TRUNCATE | False |
| storage | s3_multipart_uploads_parts | supabase_storage_admin | UPDATE | False |
| storage | vector_indexes | anon | SELECT | False |
| storage | vector_indexes | authenticated | SELECT | False |
| storage | vector_indexes | service_role | SELECT | False |
| storage | vector_indexes | supabase_storage_admin | DELETE | False |
| storage | vector_indexes | supabase_storage_admin | INSERT | False |
| storage | vector_indexes | supabase_storage_admin | MAINTAIN | False |
| storage | vector_indexes | supabase_storage_admin | REFERENCES | False |
| storage | vector_indexes | supabase_storage_admin | SELECT | False |
| storage | vector_indexes | supabase_storage_admin | TRIGGER | False |
| storage | vector_indexes | supabase_storage_admin | TRUNCATE | False |
| storage | vector_indexes | supabase_storage_admin | UPDATE | False |
| vault | decrypted_secrets | postgres | DELETE | True |
| vault | decrypted_secrets | postgres | REFERENCES | True |
| vault | decrypted_secrets | postgres | SELECT | True |
| vault | decrypted_secrets | postgres | TRUNCATE | True |
| vault | decrypted_secrets | service_role | DELETE | False |
| vault | decrypted_secrets | service_role | SELECT | False |
| vault | decrypted_secrets | supabase_admin | DELETE | False |
| vault | decrypted_secrets | supabase_admin | INSERT | False |
| vault | decrypted_secrets | supabase_admin | MAINTAIN | False |
| vault | decrypted_secrets | supabase_admin | REFERENCES | False |
| vault | decrypted_secrets | supabase_admin | SELECT | False |
| vault | decrypted_secrets | supabase_admin | TRIGGER | False |
| vault | decrypted_secrets | supabase_admin | TRUNCATE | False |
| vault | decrypted_secrets | supabase_admin | UPDATE | False |
| vault | secrets | postgres | DELETE | True |
| vault | secrets | postgres | REFERENCES | True |
| vault | secrets | postgres | SELECT | True |
| vault | secrets | postgres | TRUNCATE | True |
| vault | secrets | service_role | DELETE | False |
| vault | secrets | service_role | SELECT | False |
| vault | secrets | supabase_admin | DELETE | False |
| vault | secrets | supabase_admin | INSERT | False |
| vault | secrets | supabase_admin | MAINTAIN | False |
| vault | secrets | supabase_admin | REFERENCES | False |
| vault | secrets | supabase_admin | SELECT | False |
| vault | secrets | supabase_admin | TRIGGER | False |
| vault | secrets | supabase_admin | TRUNCATE | False |
| vault | secrets | supabase_admin | UPDATE | False |

### Privilèges des schémas

| Schéma | Bénéficiaire | Privilège | Délégable |
|---|---|---|---:|
| auth | anon | USAGE | False |
| auth | authenticated | USAGE | False |
| auth | dashboard_user | CREATE | False |
| auth | dashboard_user | USAGE | False |
| auth | postgres | USAGE | False |
| auth | service_role | USAGE | False |
| auth | supabase_admin | CREATE | False |
| auth | supabase_admin | USAGE | False |
| auth | supabase_auth_admin | CREATE | False |
| auth | supabase_auth_admin | USAGE | False |
| extensions | anon | USAGE | False |
| extensions | authenticated | USAGE | False |
| extensions | dashboard_user | CREATE | False |
| extensions | dashboard_user | USAGE | False |
| extensions | postgres | CREATE | False |
| extensions | postgres | USAGE | False |
| extensions | service_role | USAGE | False |
| graphql | anon | USAGE | False |
| graphql | authenticated | USAGE | False |
| graphql | postgres | USAGE | True |
| graphql | service_role | USAGE | False |
| graphql | supabase_admin | CREATE | False |
| graphql | supabase_admin | USAGE | False |
| graphql_public | anon | USAGE | False |
| graphql_public | authenticated | USAGE | False |
| graphql_public | postgres | USAGE | True |
| graphql_public | service_role | USAGE | False |
| graphql_public | supabase_admin | CREATE | False |
| graphql_public | supabase_admin | USAGE | False |
| pgbouncer | pgbouncer | CREATE | False |
| pgbouncer | pgbouncer | USAGE | False |
| public | PUBLIC | USAGE | False |
| public | anon | USAGE | False |
| public | authenticated | USAGE | False |
| public | pg_database_owner | CREATE | False |
| public | pg_database_owner | USAGE | False |
| public | postgres | USAGE | False |
| public | service_role | USAGE | False |
| realtime | anon | USAGE | False |
| realtime | authenticated | USAGE | False |
| realtime | postgres | USAGE | True |
| realtime | service_role | USAGE | False |
| realtime | supabase_admin | CREATE | False |
| realtime | supabase_admin | USAGE | False |
| realtime | supabase_realtime_admin | CREATE | False |
| realtime | supabase_realtime_admin | USAGE | False |
| storage | anon | USAGE | False |
| storage | authenticated | USAGE | False |
| storage | dashboard_user | CREATE | False |
| storage | dashboard_user | USAGE | False |
| storage | postgres | USAGE | True |
| storage | service_role | USAGE | False |
| storage | supabase_admin | CREATE | False |
| storage | supabase_admin | USAGE | False |
| storage | supabase_storage_admin | CREATE | True |
| storage | supabase_storage_admin | USAGE | True |
| vault | postgres | USAGE | True |
| vault | service_role | USAGE | False |
| vault | supabase_admin | CREATE | False |
| vault | supabase_admin | USAGE | False |

### Attributs des rôles

| Rôle | Superuser | Create role | Create DB | Réplication | BYPASSRLS | Connexion |
|---|---:|---:|---:|---:|---:|---:|
| anon | False | False | False | False | False | False |
| authenticated | False | False | False | False | False | False |
| postgres | False | True | True | True | True | True |
| service_role | False | False | False | False | True | False |

### Tous les schémas

| Schéma | Propriétaire | USAGE session | CREATE session | ACL catalogue |
|---|---|---:|---:|---|
| auth | supabase_admin | True | False | {supabase_admin=UC/supabase_admin,anon=U/supabase_admin,authenticated=U/supabase_admin,service_role=U/supabase_admin,supabase_auth_admin=UC/supabase_admin,dashboard_user=UC/supabase_admin,postgres=U/supabase_admin} |
| extensions | postgres | True | True | {postgres=UC/postgres,anon=U/postgres,authenticated=U/postgres,service_role=U/postgres,dashboard_user=UC/postgres} |
| graphql | supabase_admin | True | False | {supabase_admin=UC/supabase_admin,postgres=U*/supabase_admin,anon=U/supabase_admin,authenticated=U/supabase_admin,service_role=U/supabase_admin} |
| graphql_public | supabase_admin | True | False | {supabase_admin=UC/supabase_admin,postgres=U*/supabase_admin,anon=U/supabase_admin,authenticated=U/supabase_admin,service_role=U/supabase_admin} |
| information_schema | supabase_admin | True | False | {supabase_admin=UC/supabase_admin,=U/supabase_admin} |
| pg_catalog | supabase_admin | True | False | {supabase_admin=UC/supabase_admin,=U/supabase_admin} |
| pg_temp_11 | supabase_admin | True | False |  |
| pg_temp_13 | supabase_admin | True | False |  |
| pg_temp_16 | supabase_admin | True | False |  |
| pg_temp_18 | supabase_admin | True | False |  |
| pg_temp_22 | supabase_admin | True | False |  |
| pg_temp_27 | supabase_admin | True | False |  |
| pg_temp_31 | supabase_admin | True | False |  |
| pg_temp_32 | supabase_admin | True | False |  |
| pg_temp_33 | supabase_admin | True | False |  |
| pg_temp_40 | supabase_admin | True | False |  |
| pg_temp_47 | supabase_admin | True | False |  |
| pg_temp_52 | supabase_admin | True | False |  |
| pg_temp_54 | supabase_admin | True | False |  |
| pg_temp_55 | supabase_admin | True | False |  |
| pg_temp_57 | supabase_admin | True | False |  |
| pg_temp_59 | supabase_admin | True | False |  |
| pg_toast | supabase_admin | True | False |  |
| pg_toast_temp_11 | supabase_admin | True | False |  |
| pg_toast_temp_13 | supabase_admin | True | False |  |
| pg_toast_temp_16 | supabase_admin | True | False |  |
| pg_toast_temp_18 | supabase_admin | True | False |  |
| pg_toast_temp_22 | supabase_admin | True | False |  |
| pg_toast_temp_27 | supabase_admin | True | False |  |
| pg_toast_temp_31 | supabase_admin | True | False |  |
| pg_toast_temp_32 | supabase_admin | True | False |  |
| pg_toast_temp_33 | supabase_admin | True | False |  |
| pg_toast_temp_40 | supabase_admin | True | False |  |
| pg_toast_temp_47 | supabase_admin | True | False |  |
| pg_toast_temp_52 | supabase_admin | True | False |  |
| pg_toast_temp_54 | supabase_admin | True | False |  |
| pg_toast_temp_55 | supabase_admin | True | False |  |
| pg_toast_temp_57 | supabase_admin | True | False |  |
| pg_toast_temp_59 | supabase_admin | True | False |  |
| pgbouncer | pgbouncer | True | False |  |
| public | pg_database_owner | True | True | {pg_database_owner=UC/pg_database_owner,=U/pg_database_owner,postgres=U/pg_database_owner,anon=U/pg_database_owner,authenticated=U/pg_database_owner,service_role=U/pg_database_owner} |
| realtime | supabase_admin | True | False | {supabase_admin=UC/supabase_admin,postgres=U*/supabase_admin,anon=U/supabase_admin,service_role=U/supabase_admin,supabase_realtime_admin=UC/supabase_admin,authenticated=U/supabase_admin} |
| storage | supabase_admin | True | False | {supabase_admin=UC/supabase_admin,postgres=U*/supabase_admin,anon=U/supabase_admin,authenticated=U/supabase_admin,service_role=U/supabase_admin,supabase_storage_admin=U*C*/supabase_admin,dashboard_user=UC/supabase_admin} |
| vault | supabase_admin | True | False | {supabase_admin=UC/supabase_admin,postgres=U*/supabase_admin,service_role=U/supabase_admin} |
