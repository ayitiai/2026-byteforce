import ChartPanel from '../../ui/ChartPanel.jsx'
import ListPage from '../../ui/ListPage.jsx'
import { formatDate, formatNumber } from '../../ui/format.js'
import { useResourceList } from '../../core/hooks.js'
import { ErrorPanel, LoadingRows, Panel, PageHeader, QueryBoundary, StatCard, StatusBadge } from '../../ui/primitives.jsx'
import { corporaApi } from '../knowledge/api.js'
import { activityApi } from './api.js'
import { useAnalyticsMetrics, useOverviewMetrics } from './hooks.js'
import { useT } from '../../../lib/i18n.js'

/** Corpus availability as reported by the API (no inference from the frontend). */
function CorpusStatus() {
  const query = useResourceList(corporaApi, { pageSize: 20 })
  const t = useT()
  return (
    <Panel title={t('État des corpus')} description={t('Disponibilité et dernière synchronisation déclarées par le serveur.')}>
      <QueryBoundary query={query}>
        {(data) => (
          <ul className="divide-y divide-line text-sm">
            {data.items.map((corpus) => (
              <li key={corpus.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                <span className="min-w-0 flex-1 font-medium text-fg">{corpus.label}</span>
                <span className="text-xs tabular-nums text-fg-muted">{corpus.lastSyncedAt ? formatDate(corpus.lastSyncedAt) : '—'}</span>
                <StatusBadge status={corpus.status} />
              </li>
            ))}
          </ul>
        )}
      </QueryBoundary>
    </Panel>
  )
}

export function Overview() {
  const query = useOverviewMetrics()
  const t = useT()
  return (
    <>
      <PageHeader title={t('Vue d’ensemble')} description={t('État général de la plateforme JuriPredict AI.')} />
      {query.isPending && <LoadingRows />}
      {query.isError && <ErrorPanel error={query.error} onRetry={() => query.refetch()} />}
      {query.data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label={t('Utilisateurs actifs')} value={formatNumber(query.data.activeUsers)} hint={t('30 derniers jours')} />
            <StatCard label={t('Questions traitées')} value={formatNumber(query.data.questions)} hint={t('30 derniers jours')} />
            <StatCard label={t('Analyses avec source')} value={`${query.data.citationRate} %`} hint={t('Au moins une source liée')} />
            <StatCard label={t('Validations en attente')} value={query.data.pendingReviews} hint={t('Experts juridiques')} />
          </div>
          <ChartPanel title={t('Questions par jour')} data={query.data.questionsPerDay} xKey="day" yKey="value" valueLabel={t('Questions')} />
        </div>
      )}
      <div className="mt-4"><CorpusStatus /></div>
    </>
  )
}

export function Analytics() {
  const query = useAnalyticsMetrics()
  const t = useT()
  return (
    <>
      <PageHeader title={t('Analytique')} description={t('Usage de l’assistant par langue et par texte du corpus.')} />
      <QueryBoundary query={query}>
        {(data) => (
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartPanel title={t('Temps de réponse médian')} data={data.latencyPerDay} xKey="day" yKey="value" unit="ms" valueLabel={t('Temps de réponse')} />
            <ChartPanel title={t('Questions par langue')} type="bar" data={data.questionsByLanguage} xKey="label" yKey="value" valueLabel={t('Questions')} />
            <ChartPanel title={t('Questions par texte')} type="bar" data={data.questionsByDocument} xKey="label" yKey="value" valueLabel={t('Questions')} color="var(--jp-chart-2)" />
          </div>
        )}
      </QueryBoundary>
    </>
  )
}

export function Activity() {
  const t = useT()
  return (
    <ListPage
      title={t('Activité')}
      description={t('Dernières actions réalisées dans le Control Center.')}
      resource={activityApi}
      columns={[
        { key: 'actor', label: t('Personne') },
        { key: 'action', label: t('Action') },
        { key: 'createdAt', label: t('Date'), render: (row) => formatDate(row.createdAt) },
      ]}
    />
  )
}
