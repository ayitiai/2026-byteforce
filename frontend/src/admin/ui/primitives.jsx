import { TriangleAlert } from 'lucide-react'
import Badge from '../../components/ui/Badge.jsx'
import Button from '../../components/ui/Button.jsx'
import { cx } from '../../lib/cx.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useT } from '../../lib/i18n.js'
import { STATUSES } from './status.js'

export function PageHeader({ title, description, actions }) {
  const t = useT()
  useDocumentTitle(t(title))
  return (
    <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-fg">{t(title)}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-fg-muted">{t(description)}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

export function Panel({ title, description, actions, className, children }) {
  const t = useT()
  return (
    <section className={cx('rounded-2xl border border-line bg-surface p-4 sm:p-5', className)}>
      {(title || actions) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-fg">{t(title)}</h2>}
            {description && <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">{t(description)}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

export function StatCard({ label, value, hint }) {
  const t = useT()
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <p className="text-xs font-medium text-fg-muted">{t(label)}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-fg">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-fg-subtle">{t(hint)}</p>}
    </div>
  )
}

export function StatusBadge({ status }) {
  const t = useT()
  const entry = STATUSES[status]
  if (!entry) return <Badge>{status}</Badge>
  const Icon = entry.icon
  return (
    <Badge tone={entry.tone}>
      <Icon size={11} aria-hidden="true" /> {t(entry.label)}
    </Badge>
  )
}

export function DetailList({ items }) {
  const t = useT()
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-fg-muted">{t(label)}</dt>
          <dd className="mt-0.5 break-words text-sm text-fg">{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

export function ErrorPanel({ error, onRetry }) {
  const t = useT()
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border border-danger/30 bg-danger-soft p-6 text-center text-sm text-fg">
      <TriangleAlert size={20} aria-hidden="true" className="text-danger" />
      <p>{t(error?.message ?? 'Le chargement a échoué.')}</p>
      {onRetry && <Button size="sm" onClick={onRetry}>{t('Réessayer')}</Button>}
    </div>
  )
}

export function LoadingRows({ rows = 5 }) {
  const t = useT()
  return (
    <div role="status" aria-label={t('Chargement…')} className="space-y-2">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-11 animate-pulse rounded-xl bg-surface-2" />
      ))}
    </div>
  )
}

/** Handles the loading and error states of a query, then renders its data. */
export function QueryBoundary({ query, children }) {
  if (query.isPending) return <LoadingRows />
  if (query.isError) return <ErrorPanel error={query.error} onRetry={() => query.refetch()} />
  return children(query.data)
}
