# Matrice d'autorisation cible

Les rôles présents dans le code sont `admin`, `ai_engineer`, `data_manager`, `legal_expert`; aucun `super_admin` n'est déclaré. Les permissions frontend existantes figurent dans `frontend/src/admin/core/permissions.js`. La matrice ci-dessous propose l'enforcement backend à conserver/ajouter; les noms ne deviennent effectifs que lorsqu'ils sont attachés aux décorateurs Nest.

| Domaine / opération | Permission existante | Rôles candidats selon UI | MFA AAL2 |
|---|---|---|---|
| Dashboard/metrics/activity READ | `dashboard:read` | admin, ai_engineer, data_manager, legal_expert | non |
| Users list/detail READ | `users:read` (Backend actuel liste exige `users:list`) | admin | oui pour détail PII si politique le demande |
| Invite/suspend/restore user | `users:write` | admin | oui |
| Roles/permissions read/write | `users:read` / `roles:write` | admin | oui sur mutation |
| Subscriptions READ | `subscriptions:read` | admin | non |
| Models READ/write | `models:read`, `models:write` | admin, ai_engineer | oui pour mutation registre |
| Training run/cancel | `training:run` | admin, ai_engineer | oui lancement/coût |
| Deploy/rollback | `deployment:run` | admin, ai_engineer | oui |
| Evaluation run | `evaluation:run` | admin, ai_engineer | oui si coût élevé |
| Dataset/document READ/write | `datasets:read`, `datasets:write` | admin, ai_engineer, data_manager, legal_expert (lecture) | oui upload/suppression |
| RAG run/index/retrieval test | `rag:run` | admin, ai_engineer, data_manager | oui indexation/coût |
| Legal sources READ | `legal:read` | admin, ai_engineer, data_manager, legal_expert | non |
| Legal review decision | `legal:validate` | admin, legal_expert | oui pour approve/reject |
| Conversations/feedback/health/API telemetry READ | `monitoring:read` | admin, ai_engineer, data_manager | non; contenu sensible minimisé |
| Security events, sessions, logs, access READ | `security:read` | admin | oui selon sensibilité des données |
| Revoke session / change access | `security:write` | admin | oui |
| Settings / integrations READ | `settings:read` | admin, ai_engineer (lecture selon UI) | non |
| Settings mutation | `settings:write` | admin | oui; secrets jamais retournés |

## Règles d'application

1. AuthGuard vérifie access token et construit principal depuis claims signés; aucune identité/permission depuis payload navigateur.
2. RolesGuard et PermissionsGuard doivent protéger chaque endpoint côté Nest, deny-by-default sur espace admin. Si endpoint utilise ressource, scope d'accès dans query/service.
3. MfaGuard vérifie `aal2` sur requête d'écriture elle-même; un passage antérieur de la garde React ne suffit pas.
4. Vérifier provisionnement/révocation Supabase `app_metadata`. Les tables SQL `roles`/`user-role` et metadata ne doivent pas être deux autorités concurrentes.
5. Aucune politique d'élévation via self-service; endpoint d'attribution de rôle séparé, idempotent, AAL2, double validation si le risque produit l'exige.
6. Auditer les mutations sans enregistrer récit juridique, token ni secret. Rate-limit actions coûteuses.

Les rôles candidats reprennent l'UI; le mapping réel de permissions n'a pas été testé avec Supabase ni environnement HTTP.
