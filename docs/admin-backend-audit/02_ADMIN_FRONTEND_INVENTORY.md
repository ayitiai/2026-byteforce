# Inventaire du panneau d'administration

Source des routes : `frontend/src/admin/navigation.js`; montage `/admin/*` dans `frontend/src/App.jsx`; guard `AdminGuard`, shell `AdminShell`, pages lazy via `AdminApp`. 37 entrées (incluant 3 routes détail cachées), 7 sections.

| Route relative à `/admin` | Page | Fonction / source |
|---|---|---|
| `/`, `/analytics`, `/activity` | Overview, Analytics, Activity | KPI/charts et liste activité via metrics/activity; corpus overview via corpora |
| `/users`, `/users/:id`, `/roles`, `/permissions`, `/subscriptions` | Users, UserDetails, Roles, Permissions, Subscriptions | liste/détail, invite/suspend, matrice rôles locale, abonnements |
| `/ai/models`, `/ai/models/:id`, `/ai/versions`, `/ai/training`, `/ai/experiments`, `/ai/deployment`, `/ai/evaluation` | Models, ModelDetails, ModelVersions, Training, Experiments, Deployment, Evaluation | registry, versions, training, expérimentation et actions run/deploy/rollback |
| `/knowledge/corpora`, `/knowledge/datasets`, `/knowledge/datasets/:id`, `/knowledge/documents`, `/knowledge/rag`, `/knowledge/indexes`, `/knowledge/sources`, `/knowledge/validation` | Corpora, Datasets, DatasetDetails, Documents, RagPipeline, VectorIndexes, LegalSources, LegalValidation | list/forms, upload, index/RAG actions, revue juridique |
| `/monitoring/conversations`, `/monitoring/feedback`, `/monitoring/health`, `/monitoring/api` | Conversations, Feedback, SystemHealth, ApiMonitoring | vues agrégées, santé et métriques |
| `/security`, `/security/sessions`, `/security/audit`, `/security/access` | SecurityCenter, Sessions, AuditLogs, AccessControl | événements, révocation session, audit logs, policies |
| `/settings`, `/settings/ai`, `/settings/integrations`, `/settings/notifications`, `/settings/privacy`, `/settings/retention` | GeneralSettings, AiConfiguration, ApiIntegrations, Notifications, Privacy, DataRetention | formulaire de lecture/mise à jour ou listes intégrations |

Composants partagés : `ListPage`, `DataTable`, `ChartPanel`, `SchemaForm`, `ActionButton`, `Can`, `QueryBoundary`; hooks `useResourceList`, `useResourceItem`, mutations invalident React Query. Pas de React Context admin observé; état session via Zustand. Auth `getAccessToken`, bearer dans `adminRequest`, délai 30 s, erreurs normalisées. Navigation/permissions frontend ne sont pas une frontière sécurité.

Modes : si USE_MOCKS actif, les lectures listes/détails proviennent de `src/admin/mocks/index.js`; les écritures jettent `BackendNotConnectedError`. Hors mocks toutes les ressources ciblent `API_BASE_URL + /api/v1/admin/...`. Le mode démo ne prouve pas la persistance serveur.
