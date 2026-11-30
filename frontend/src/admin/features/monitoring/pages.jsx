import { useT } from '../../../lib/i18n.js'
import { useResourceList } from '../../core/hooks.js'
import ListPage from '../../ui/ListPage.jsx'
import { formatDate, formatNumber } from '../../ui/format.js'
import { PageHeader, Panel, QueryBoundary, StatusBadge } from '../../ui/primitives.jsx'
import { apiEndpointsApi, conversationsApi, feedbackApi, servicesApi } from './api.js'

export function Conversations() {
  return (
    <ListPage
      title="Conversations"
      description="Données agrégées et anonymisées : le contenu des échanges n’est pas affiché."
      resource={conversationsApi}
      filters={[
        { key: 'language', label: 'Langue', options: [['fr', 'Français'], ['ht', 'Kreyòl ayisyen']] },
        { key: 'plan', label: 'Formule', options: [['Pro', 'Pro'], ['Standard', 'Standard']] },
      ]}
      columns={[
        { key: 'topic', label: 'Thème' },
        { key: 'language', label: 'Langue' },
        { key: 'plan', label: 'Formule' },
        { key: 'messages', label: 'Messages' },
        { key: 'citations', label: 'Citations' },
        { key: 'createdAt', label: 'Date', render: (row) => formatDate(row.createdAt) },
      ]}
    />
  )
}

export function Feedback() {
  const t = useT()
  return (
    <ListPage
      title="Retours utilisateurs"
      description="Avis laissés sur les réponses."
      resource={feedbackApi}
      filters={[{ key: 'rating', label: 'Avis', options: [['positive', 'Positif'], ['negative', 'À améliorer']] }]}
      columns={[
        { key: 'comment', label: 'Commentaire' },
        { key: 'rating', label: 'Avis', render: (row) => t(row.rating === 'positive' ? 'Positif' : 'À améliorer') },
        { key: 'plan', label: 'Formule' },
        { key: 'createdAt', label: 'Date', render: (row) => formatDate(row.createdAt) },
      ]}
    />
  )
}

export function SystemHealth() {
  const t = useT()
  const query = useResourceList(servicesApi, { pageSize: 50 })
  return (
    <>
      <PageHeader title="État du système" description="Disponibilité des services de la plateforme." />
      <QueryBoundary query={query}>
        {(data) => (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((service) => (
              <li key={service.id}>
                <Panel title={service.name} actions={<StatusBadge status={service.status} />}>
                  <p className="text-sm text-fg-muted">
                    {service.latencyMs === null ? t('Latence indisponible') : `${t('Latence')} : ${service.latencyMs} ms`}
                  </p>
                </Panel>
              </li>
            ))}
          </ul>
        )}
      </QueryBoundary>
    </>
  )
}

export function ApiMonitoring() {
  return (
    <ListPage
      title="Monitoring de l’API"
      description="Volume, erreurs et latence par endpoint."
      resource={apiEndpointsApi}
      columns={[
        { key: 'path', label: 'Endpoint', render: (row) => <code className="text-xs">{row.method} {row.path}</code> },
        { key: 'requests', label: 'Requêtes', render: (row) => formatNumber(row.requests) },
        { key: 'errorRate', label: 'Erreurs', render: (row) => `${row.errorRate} %` },
        { key: 'p95Ms', label: 'Latence p95', render: (row) => `${row.p95Ms} ms` },
      ]}
    />
  )
}
