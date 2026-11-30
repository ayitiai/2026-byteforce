import {
  Activity, BarChart3, BookCheck, Boxes, BrainCircuit, CreditCard, Database, FileClock, FileText, FlaskConical,
  Gauge, GitBranch, Library, HeartPulse, KeyRound, Landmark, LayoutDashboard, Lock, MessageSquare, MonitorSmartphone,
  Network, PlugZap, Rocket, Scale, Settings, ShieldCheck, ShieldHalf, SlidersHorizontal, Star, Timer, Bell,
  UserCog, Users, Workflow,
} from 'lucide-react'

const dashboard = () => import('./features/dashboard/pages.jsx')
const administration = () => import('./features/administration/pages.jsx')
const ai = () => import('./features/ai/pages.jsx')
const knowledge = () => import('./features/knowledge/pages.jsx')
const monitoring = () => import('./features/monitoring/pages.jsx')
const security = () => import('./features/security/pages.jsx')
const configuration = () => import('./features/configuration/pages.jsx')

/**
 * Single source of the Control Center structure: sidebar and routes.
 * `load` + `page` name a lazily loaded page; `hidden` items are routes only.
 */
export const ADMIN_SECTIONS = [
  {
    label: 'Tableau de bord',
    items: [
      { path: '', label: 'Vue d’ensemble', icon: LayoutDashboard, permission: 'dashboard:read', load: dashboard, page: 'Overview' },
      { path: 'analytics', label: 'Analytique', icon: BarChart3, permission: 'dashboard:read', load: dashboard, page: 'Analytics' },
      { path: 'activity', label: 'Activité', icon: Activity, permission: 'dashboard:read', load: dashboard, page: 'Activity' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { path: 'users', label: 'Utilisateurs', icon: Users, permission: 'users:read', load: administration, page: 'Users' },
      { path: 'users/:id', permission: 'users:read', load: administration, page: 'UserDetails', hidden: true },
      { path: 'roles', label: 'Rôles', icon: UserCog, permission: 'users:read', load: administration, page: 'Roles' },
      { path: 'permissions', label: 'Permissions', icon: KeyRound, permission: 'users:read', load: administration, page: 'Permissions' },
      { path: 'subscriptions', label: 'Abonnements', icon: CreditCard, permission: 'subscriptions:read', load: administration, page: 'Subscriptions' },
    ],
  },
  {
    label: 'Gestion de l’IA',
    items: [
      { path: 'ai/models', label: 'Modèles IA', icon: BrainCircuit, permission: 'models:read', load: ai, page: 'Models' },
      { path: 'ai/models/:id', permission: 'models:read', load: ai, page: 'ModelDetails', hidden: true },
      { path: 'ai/versions', label: 'Versions', icon: GitBranch, permission: 'models:read', load: ai, page: 'ModelVersions' },
      { path: 'ai/training', label: 'Entraînement', icon: Gauge, permission: 'models:read', load: ai, page: 'Training' },
      { path: 'ai/experiments', label: 'Expériences', icon: FlaskConical, permission: 'models:read', load: ai, page: 'Experiments' },
      { path: 'ai/deployment', label: 'Déploiement', icon: Rocket, permission: 'models:read', load: ai, page: 'Deployment' },
      { path: 'ai/evaluation', label: 'Évaluation', icon: Scale, permission: 'models:read', load: ai, page: 'Evaluation' },
    ],
  },
  {
    label: 'Centre de connaissances',
    items: [
      { path: 'knowledge/corpora', label: 'Corpus', icon: Library, permission: 'datasets:read', load: knowledge, page: 'Corpora' },
      { path: 'knowledge/datasets', label: 'Jeux de données', icon: Database, permission: 'datasets:read', load: knowledge, page: 'Datasets' },
      { path: 'knowledge/datasets/:id', permission: 'datasets:read', load: knowledge, page: 'DatasetDetails', hidden: true },
      { path: 'knowledge/documents', label: 'Documents', icon: FileText, permission: 'datasets:read', load: knowledge, page: 'Documents' },
      { path: 'knowledge/rag', label: 'Pipeline RAG', icon: Workflow, permission: 'datasets:read', load: knowledge, page: 'RagPipeline' },
      { path: 'knowledge/indexes', label: 'Index vectoriels', icon: Boxes, permission: 'datasets:read', load: knowledge, page: 'VectorIndexes' },
      { path: 'knowledge/sources', label: 'Sources juridiques', icon: Landmark, permission: 'legal:read', load: knowledge, page: 'LegalSources' },
      { path: 'knowledge/validation', label: 'Validation juridique', icon: BookCheck, permission: 'legal:read', load: knowledge, page: 'LegalValidation' },
    ],
  },
  {
    label: 'Monitoring',
    items: [
      { path: 'monitoring/conversations', label: 'Conversations', icon: MessageSquare, permission: 'monitoring:read', load: monitoring, page: 'Conversations' },
      { path: 'monitoring/feedback', label: 'Retours', icon: Star, permission: 'monitoring:read', load: monitoring, page: 'Feedback' },
      { path: 'monitoring/health', label: 'État du système', icon: HeartPulse, permission: 'monitoring:read', load: monitoring, page: 'SystemHealth' },
      { path: 'monitoring/api', label: 'Monitoring API', icon: Network, permission: 'monitoring:read', load: monitoring, page: 'ApiMonitoring' },
    ],
  },
  {
    label: 'Sécurité',
    items: [
      { path: 'security', label: 'Centre de sécurité', icon: ShieldCheck, permission: 'security:read', load: security, page: 'SecurityCenter' },
      { path: 'security/sessions', label: 'Sessions', icon: MonitorSmartphone, permission: 'security:read', load: security, page: 'Sessions' },
      { path: 'security/audit', label: 'Journaux d’audit', icon: FileClock, permission: 'security:read', load: security, page: 'AuditLogs' },
      { path: 'security/access', label: 'Contrôle d’accès', icon: ShieldHalf, permission: 'security:read', load: security, page: 'AccessControl' },
    ],
  },
  {
    label: 'Configuration',
    items: [
      { path: 'settings', label: 'Général', icon: Settings, permission: 'settings:read', load: configuration, page: 'GeneralSettings' },
      { path: 'settings/ai', label: 'Configuration IA', icon: SlidersHorizontal, permission: 'settings:read', load: configuration, page: 'AiConfiguration' },
      { path: 'settings/integrations', label: 'Intégrations API', icon: PlugZap, permission: 'settings:read', load: configuration, page: 'ApiIntegrations' },
      { path: 'settings/notifications', label: 'Notifications', icon: Bell, permission: 'settings:read', load: configuration, page: 'Notifications' },
      { path: 'settings/privacy', label: 'Confidentialité', icon: Lock, permission: 'settings:read', load: configuration, page: 'Privacy' },
      { path: 'settings/retention', label: 'Conservation', icon: Timer, permission: 'settings:read', load: configuration, page: 'DataRetention' },
    ],
  },
]

export const ADMIN_ROUTES = ADMIN_SECTIONS.flatMap(({ items }) => items)

/** Sidebar sections visible to a role, without empty sections. */
export function visibleSections(can) {
  return ADMIN_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.hidden && can(item.permission)),
  })).filter(({ items }) => items.length)
}
