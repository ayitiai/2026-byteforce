import { ChevronLeft, ChevronRight, Inbox, Search } from 'lucide-react'
import { useState } from 'react'
import EmptyState from '../../components/ui/EmptyState.jsx'
import IconButton from '../../components/ui/IconButton.jsx'
import { useT } from '../../lib/i18n.js'
import { useResourceList } from '../core/hooks.js'
import DataTable from './DataTable.jsx'
import { ErrorPanel, LoadingRows, PageHeader } from './primitives.jsx'

const PAGE_SIZE = 10

/** Paginated, searchable and filterable collection; the base of the list pages. */
export default function ListPage({ title, description, resource, columns, filters = [], baseParams, actions, rowTo, rowActions, notice, embedded, refreshMs }) {
  const t = useT()
  const [search, setSearch] = useState('')
  const [values, setValues] = useState({})
  const [page, setPage] = useState(1)
  // refreshMs: periodic reload for long-running server tasks (state always comes from the API).
  const query = useResourceList(resource, { ...baseParams, ...values, search, page, pageSize: PAGE_SIZE }, refreshMs ? { refetchInterval: refreshMs } : {})
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE))

  function setFilter(key, value) {
    setValues((current) => ({ ...current, [key]: value }))
    setPage(1)
  }

  return (
    <>
      {!embedded && <PageHeader title={title} description={description} actions={actions} />}
      {notice}
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            aria-label={t('Rechercher')}
            placeholder={t('Rechercher')}
            className="h-10 w-full rounded-xl border border-line-strong bg-surface pl-9 pr-3 text-sm text-fg outline-none placeholder:text-fg-subtle focus:border-primary"
          />
        </div>
        {filters.map(({ key, label, options }) => (
          <select
            key={key}
            aria-label={t(label)}
            value={values[key] ?? ''}
            onChange={(event) => setFilter(key, event.target.value)}
            className="h-10 rounded-xl border border-line-strong bg-surface px-3 text-sm text-fg outline-none focus:border-primary"
          >
            <option value="">{t(label)} : {t('tous')}</option>
            {options.map(([value, optionLabel]) => <option key={value} value={value}>{t(optionLabel)}</option>)}
          </select>
        ))}
      </div>

      {query.isPending && <LoadingRows />}
      {query.isError && <ErrorPanel error={query.error} onRetry={() => query.refetch()} />}
      {query.data && !query.data.items.length && (
        <EmptyState
          icon={Inbox}
          title={t('Aucun résultat')}
          description={t(search || Object.values(values).some(Boolean) ? 'Modifiez la recherche ou les filtres.' : 'Rien à afficher pour le moment.')}
        />
      )}
      {query.data?.items.length > 0 && (
        <>
          <DataTable caption={title} columns={columns} rows={query.data.items} rowTo={rowTo} actions={rowActions} />
          <div className="mt-3 flex items-center justify-between text-sm text-fg-muted">
            <span>{query.data.total} {t(query.data.total > 1 ? 'éléments' : 'élément')}</span>
            {pageCount > 1 && (
              <div className="flex items-center gap-1">
                <IconButton label={t('Page précédente')} size="sm" tooltip={false} disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  <ChevronLeft size={16} aria-hidden="true" />
                </IconButton>
                <span className="tabular-nums">{page} / {pageCount}</span>
                <IconButton label={t('Page suivante')} size="sm" tooltip={false} disabled={page >= pageCount} onClick={() => setPage(page + 1)}>
                  <ChevronRight size={16} aria-hidden="true" />
                </IconButton>
              </div>
            )}
          </div>
        </>
      )}
    </>
  )
}
