import { LogOut } from 'lucide-react'
import { useT } from '../../../lib/i18n.js'
import { ADMIN_REQUIRE_MFA } from '../../../services/config.js'
import ActionButton from '../../ui/ActionButton.jsx'
import ListPage from '../../ui/ListPage.jsx'
import { formatDate } from '../../ui/format.js'
import { Panel, StatusBadge } from '../../ui/primitives.jsx'
import { statusOptions } from '../../ui/status.js'
import { accessPoliciesApi, auditLogsApi, securityEventsApi, sessionsApi } from './api.js'

export function SecurityCenter() {
  const t = useT()
  return (
    <ListPage
      title="Centre de sécurité"
      description="Événements de sécurité récents."
      notice={
        <Panel title="Double authentification" className="mb-4">
          <p className="text-sm text-fg-muted">
            {t(ADMIN_REQUIRE_MFA ? 'Obligatoire pour accéder au Control Center.' : 'Désactivée par la configuration : à activer en production.')}
          </p>
        </Panel>
      }
      resource={securityEventsApi}
      filters={[{ key: 'severity', label: 'Gravité', options: [['warning', 'Attention'], ['info', 'Information']] }]}
      columns={[
        { key: 'event', label: 'Événement' },
        { key: 'severity', label: 'Gravité', render: (row) => t(row.severity === 'warning' ? 'Attention' : 'Information') },
        { key: 'actor', label: 'Compte' },
        { key: 'createdAt', label: 'Date', render: (row) => formatDate(row.createdAt) },
      ]}
    />
  )
}

export function Sessions() {
  return (
    <ListPage
      title="Sessions"
      description="Sessions ouvertes sur la plateforme."
      resource={sessionsApi}
      filters={[{ key: 'status', label: 'Statut', options: statusOptions('active', 'revoked') }]}
      columns={[
        { key: 'user', label: 'Compte' },
        { key: 'device', label: 'Appareil' },
        { key: 'ip', label: 'Adresse IP' },
        { key: 'status', label: 'Statut', render: (row) => <StatusBadge status={row.status} /> },
        { key: 'lastSeen', label: 'Dernière activité', render: (row) => formatDate(row.lastSeen) },
      ]}
      rowActions={(row) =>
        row.status === 'active' && (
          <ActionButton
            permission="security:write"
            label="Révoquer"
            icon={LogOut}
            danger
            confirm={{ title: 'Révoquer cette session ?', description: 'La personne sera déconnectée de cet appareil.' }}
            run={() => sessionsApi.action(row.id, 'revoke')}
            invalidate={sessionsApi}
            success="Session révoquée."
          />
        )
      }
    />
  )
}

export function AuditLogs() {
  return (
    <ListPage
      title="Journaux d’audit"
      description="Historique des actions sensibles, en lecture seule."
      resource={auditLogsApi}
      columns={[
        { key: 'actor', label: 'Compte' },
        { key: 'action', label: 'Action' },
        { key: 'resourceType', label: 'Type de ressource' },
        { key: 'resourceId', label: 'ID de ressource' },
        { key: 'createdAt', label: 'Date', render: (row) => formatDate(row.createdAt) },
      ]}
    />
  )
}

export function AccessControl() {
  return (
    <ListPage
      title="Contrôle d’accès"
      description="Règles appliquées par le serveur, notamment les politiques RLS."
      resource={accessPoliciesApi}
      columns={[
        { key: 'name', label: 'Règle' },
        { key: 'resource', label: 'Ressource' },
        { key: 'roles', label: 'Rôles' },
        { key: 'status', label: 'Statut', render: (row) => <StatusBadge status={row.status} /> },
      ]}
    />
  )
}
