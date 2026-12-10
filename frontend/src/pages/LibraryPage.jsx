import { Bookmark, ExternalLink, MessageSquare, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Badge from '../components/ui/Badge.jsx'
import Button from '../components/ui/Button.jsx'
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import IconButton from '../components/ui/IconButton.jsx'
import { cx } from '../lib/cx.js'
import { formatMessageTime } from '../lib/dates.js'
import { useT } from '../lib/i18n.js'
import { foldText } from '../lib/search.js'
import { useConversations } from '../stores/conversations.store.js'
import { toast } from '../stores/toast.store.js'
import { useLibrary } from '../stores/library.store.js'
import { safeExternalUrl } from '../lib/citations.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

const FILTERS = [
  { id: 'all', label: 'Tout' },
  { id: 'answer', label: 'Réponses' },
  { id: 'source', label: 'Sources' },
]

function LibraryItem({ item }) {
  const t = useT()
  const removeItem = useLibrary((state) => state.removeItem)
  const restoreItem = useLibrary((state) => state.restoreItem)
  const conversationExists = useConversations((state) => state.conversations.some(({ id }) => id === item.conversationId))

  // Removing is one click, so it can be undone.
  function remove() {
    const index = useLibrary.getState().items.findIndex(({ key }) => key === item.key)
    removeItem(item.key)
    toast({
      title: t('Retiré de vos enregistrements'),
      duration: 8000,
      action: { label: t('Annuler'), onSelect: () => restoreItem(item, index) },
    })
  }

  return (
    <li className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={item.kind === 'source' ? 'primary' : 'neutral'}>{t(item.kind === 'source' ? 'Source' : 'Réponse')}</Badge>
            <time dateTime={item.savedAt} className="text-xs text-fg-subtle">{formatMessageTime(item.savedAt)}</time>
          </div>
          <h2 className="mt-2 font-medium text-fg">{item.title}</h2>
          {item.content && <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-sm leading-relaxed text-fg-muted">{item.content}</p>}
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
            {conversationExists && (
              <Link to={`/assistant/c/${item.conversationId}`} className="inline-flex items-center gap-1.5 text-link hover:underline">
                <MessageSquare size={14} aria-hidden="true" /> {t('Ouvrir la conversation')}
              </Link>
            )}
            {safeExternalUrl(item.url) && (
              <a href={safeExternalUrl(item.url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-link hover:underline">
                <ExternalLink size={14} aria-hidden="true" /> {t('Consulter la source')}
              </a>
            )}
          </div>
        </div>
        <IconButton label={t('Retirer de mes enregistrements')} size="sm" onClick={remove}>
          <Trash2 size={15} aria-hidden="true" />
        </IconButton>
      </div>
    </li>
  )
}

export default function LibraryPage() {
  const t = useT()
  useDocumentTitle(t('Mes enregistrements'))
  const items = useLibrary((state) => state.items)
  const clearItems = useLibrary((state) => state.clearItems)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [confirmOpen, setConfirmOpen] = useState(false)

  const visible = useMemo(() => {
    const needle = foldText(query.trim())
    return items.filter(
      (item) =>
        (filter === 'all' || item.kind === filter) &&
        (!needle || foldText(`${item.title} ${item.content}`).includes(needle)),
    )
  }, [items, query, filter])

  if (!items.length) {
    return (
      <EmptyState
        icon={Bookmark}
        title={t('Vous n’avez encore rien enregistré')}
        description={t('Enregistrez une réponse ou une source avec le signet pour la retrouver ici.')}
        action={<Link to="/assistant" className="tap font-medium text-link hover:underline">{t('Ouvrir l’assistant')}</Link>}
      />
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="relative">
        <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={t('Rechercher dans mes enregistrements')}
          placeholder={t('Rechercher dans mes enregistrements')}
          className="field w-full pl-10!"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label={t('Filtrer mes enregistrements')} className="flex gap-1">
          {FILTERS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
              className={cx(
                'rounded-full px-3 py-1.5 text-sm transition-colors',
                filter === id ? 'bg-hover font-medium text-fg' : 'text-fg-muted hover:bg-hover hover:text-fg',
              )}
            >
              {t(label)}
            </button>
          ))}
        </div>
        <Button size="sm" variant="ghost" className="ml-auto text-danger!" onClick={() => setConfirmOpen(true)}>
          {t('Tout supprimer')}
        </Button>
      </div>

      {visible.length ? (
        <ul className="space-y-3">
          {visible.map((item) => <LibraryItem key={item.key} item={item} />)}
        </ul>
      ) : (
        <p className="py-10 text-center text-sm text-fg-muted">{t('Aucun élément ne correspond.')}</p>
      )}

      <p className="text-center text-xs text-fg-subtle">{t('Vos enregistrements restent dans ce navigateur.')}</p>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        danger
        title={t('Vider mes enregistrements ?')}
        description={t('Tous les éléments enregistrés seront retirés de ce navigateur. Vos conversations ne sont pas supprimées.')}
        confirmLabel={t('Tout supprimer')}
        onConfirm={clearItems}
      />
    </div>
  )
}
