# Compatibilité client admin ↔ NestJS

`frontend/src/admin/core/resources.js` fixe `BASE='/api/v1/admin'`. Le générique fournit GET collection/détail, POST create/action, PATCH update, DELETE remove. Payloads JSON sauf `FormData`; listes attendent `{items,total,page,pageSize}`. Token bearer Supabase transmis. 28 noms de collection : metrics, activity, users, subscriptions, models, model-versions, training-jobs, experiments, deployments, evaluations, corpora, datasets, documents, rag-runs, retrieval, vector-indexes, legal-sources, legal-reviews, conversations, feedback, services, api-endpoints, security-events, sessions, audit-logs, access-policies, settings, integrations.

| Fonctionnalité admin | Appel prévu | Correspondance Nest constatée |
|---|---|---|
| Dashboard / analytique / activité | `/admin/metrics`, `/admin/activity` GET | **Absents**; aucune route metrics/activity |
| Users | `/admin/users` GET/POST, `/:id` GET/PATCH/DELETE, `/:id/suspend` POST | `/users` GET/GET :id/DELETE existe avec garde admin/MFA/perms, mais chemin différent; POST/PATCH/suspend absents. Contrat réponse/pagination différent/non démontré |
| Roles / permissions | constantes frontend | Pas d'API admin; rôles et permissions serveur proviennent des claims `app_metadata`; tables roles existent |
| Subscriptions | `/admin/subscriptions` CRUD | Absent |
| AI models/jobs/experiments/deployments/evaluations | six collections/action endpoints | Absents; aucun module contrôleur correspondant |
| Corpus | `/admin/corpora` GET | Nest GET `/api/v1/corpora` existe, chemin différent et route publique |
| Datasets/documents/RAG/index/retrieval/reviews | 7 collections + upload multipart | Absents côté Nest; pas d'upload controller confirmé |
| Legal sources | `/admin/legal-sources` CRUD | Service/module de source existe; pas de controller Nest identifié |
| Conversations/feedback/health/API metrics | quatre collections | Absents |
| Security events/sessions/audit/access policies | quatre collections | Absents |
| Settings/integrations | deux collections CRUD | Absents |

Routes Nest observées hors admin : public-api `/api/v1/{corpora,analyze,search,articles/:id,explain,answers}`; users `/users/{me,,:id}`; legal-cases `/legal-cases/...`; auth `/auth/login`. Ce ne sont pas les endpoints admin attendus et certains ont des protections différentes. Conclusion statique : 0/37 routes admin connectées au chemin/backend admin correspondant. Aucune requête live envoyée.
