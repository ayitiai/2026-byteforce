// Role-based access for the Control Center. This only drives what the interface
// shows: every permission must also be enforced by the API (see docs/ADMIN.md).

export const ROLES = {
  admin: { label: 'Administrateur' },
  ai_engineer: { label: 'Ingénieur IA' },
  data_manager: { label: 'Gestionnaire de données' },
  legal_expert: { label: 'Expert juridique' },
}

export const PERMISSIONS = {
  'dashboard:read': 'Consulter le tableau de bord',
  'users:read': 'Consulter les utilisateurs',
  'users:write': 'Gérer les utilisateurs',
  'roles:write': 'Gérer les rôles et permissions',
  'subscriptions:read': 'Consulter les abonnements',
  'models:read': 'Consulter les modèles',
  'models:write': 'Enregistrer et modifier les modèles',
  'training:run': 'Lancer des entraînements',
  'deployment:run': 'Déployer et restaurer des modèles',
  'evaluation:run': 'Lancer des évaluations',
  'datasets:read': 'Consulter les jeux de données',
  'datasets:write': 'Gérer les jeux de données et documents',
  'rag:run': 'Lancer l’ingestion et l’indexation',
  'legal:read': 'Consulter les sources juridiques',
  'legal:validate': 'Valider les documents juridiques',
  'monitoring:read': 'Consulter le monitoring',
  'security:read': 'Consulter la sécurité',
  'security:write': 'Gérer les sessions et les accès',
  'settings:read': 'Consulter la configuration',
  'settings:write': 'Modifier la configuration',
}

const ALL = Object.keys(PERMISSIONS)

export const ROLE_PERMISSIONS = {
  admin: ALL,
  ai_engineer: [
    'dashboard:read', 'models:read', 'models:write', 'training:run', 'deployment:run', 'evaluation:run',
    'datasets:read', 'rag:run', 'legal:read', 'monitoring:read', 'settings:read',
  ],
  data_manager: [
    'dashboard:read', 'models:read', 'datasets:read', 'datasets:write', 'rag:run', 'legal:read', 'monitoring:read',
  ],
  legal_expert: ['dashboard:read', 'datasets:read', 'legal:read', 'legal:validate'],
}

export function can(role, permission) {
  return !permission || Boolean(ROLE_PERMISSIONS[role]?.includes(permission))
}

/**
 * Reads the role from Supabase `app_metadata`, which only the server can write.
 * `user_metadata` is editable by the user and must never grant access.
 */
export function roleFromUser(user) {
  const role = user?.app_metadata?.role
  return Object.hasOwn(ROLES, role ?? '') ? role : null
}
