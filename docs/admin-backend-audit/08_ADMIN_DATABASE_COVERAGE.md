# Couverture des données pour les fonctions admin

Les neuf tables TypeORM (user, roles, user-role, legal_case, legal_case_revision, legal_source, legal_source_chunk, legal_analysis, legal_action_step) ont migration correspondante. Ce sont les seules tables applicatives établies dans ce périmètre.

| UI / domaine | Structures présentes | Couverture manquante ou limite |
|---|---|---|
| Utilisateurs / rôles | user, roles, user-role | Endpoint admin chemin différent; create/update/invite/suspend absents; droits serveur proviennent app_metadata |
| Dossiers / historiques | legal_case, legal_case_revision | Routes utilisateur existent, aucun écran admin raccordé observé |
| Analyses / étapes | legal_analysis, legal_action_step | Persistance existe; pas de page admin spécifique raccordée |
| Sources / corpus | legal_source, legal_source_chunk | Service et public corpora existent; route admin/reviews/datasets absent |
| Abonnements | aucune entité spécifique | Collection UI subscriptions sans endpoint/modèle détecté |
| Modèles IA, versions, training, experiments, deployments, evaluations | aucune entité spécifique | UI consomme six collections sans API ni tables détectées |
| Datasets, documents, runs RAG, index vectoriels, retrieval, legal reviews | tables source/chunk seulement | Tables/workflow détaillé non présents dans TypeORM; artifacts Engine sont fichiers locaux |
| Conversations et feedback | aucune entité spécifique détectée | Collections admin sans endpoint/persistance Backend identifiés; conversations navigateur sont localStorage |
| Activité, audit logs, security events, sessions, access policies | aucune table/entité dédiée détectée | fonctions d'audit/sécurité admin non raccordées; certains logs peuvent résider dans fournisseur externe non vérifié |
| settings, integrations, notifications, retention | aucune table/entité dédiée détectée | formulaires de paramètres appellent `/admin/settings`; persistence Backend absente |
| KPI/analytics/health/API metrics | aucune table dédiée détectée | pourraient être calculées/observabilité externe; endpoint/service de calcul absent du code relevé |

La colonne « manquante » signifie absent du modèle TypeORM/migrations du workspace, pas qu'une table externe nécessairement n'existe pas. Aucun enregistrement de test ou base externe consulté.
