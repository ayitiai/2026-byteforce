import { Archive, MessageSquare, Search, SquarePen, X } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { cx } from '../../lib/cx.js'
import { useT } from '../../lib/i18n.js'
import { formatMessageTime } from '../../lib/dates.js'
import { focusComposer } from '../../lib/platform.js'
import { searchConversations } from '../../lib/search.js'
import { useConversations } from '../../stores/conversations.store.js'
import { useUi } from '../../stores/ui.store.js'
import Dialog from '../ui/Dialog.jsx'
import IconButton from '../ui/IconButton.jsx'

const PAGE_SIZE = 20
const RECENT_COUNT = 8

function Highlight({ text, match }) {
  if (!match) return text
  const chars = Array.from(text)
  return (
    <>
      {chars.slice(0, match.start).join('')}
      <mark className="rounded bg-primary-soft px-0.5 text-primary">
        {chars.slice(match.start, match.start + match.length).join('')}
      </mark>
      {chars.slice(match.start + match.length).join('')}
    </>
  )
}

function SearchPanel({ onClose }) {
  const t = useT()
  const navigate = useNavigate()
  const allConversations = useConversations((state) => state.conversations)
  const conversations = useMemo(() => allConversations.filter(({ ephemeral }) => !ephemeral), [allConversations])
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const listId = useId()

  const searching = query.trim().length > 0
  const results = useMemo(
    () =>
      searching
        ? searchConversations(conversations, query)
        : [...conversations]
            .filter((conversation) => !conversation.archived)
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .slice(0, RECENT_COUNT)
            .map((conversation) => ({ conversation, titleMatch: null, snippet: null })),
    [conversations, query, searching],
  )
  const visibleResults = results.slice(0, visibleCount)

  // Option 0 is always "new conversation".
  const options = [
    { id: 'new', run: () => { navigate('/assistant'); focusComposer() } },
    ...visibleResults.map(({ conversation }) => ({
      id: conversation.id,
      run: () => navigate(`/assistant/c/${conversation.id}`),
    })),
  ]

  function select(index) {
    options[index]?.run()
    onClose()
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActiveIndex((index) => (index + step + options.length) % options.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      select(activeIndex)
    }
  }

  const optionId = (index) => `${listId}-option-${index}`
  const optionClass = (index) =>
    cx(
      'flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-left',
      index === activeIndex ? 'bg-hover' : 'hover:bg-hover',
    )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <Search size={18} aria-hidden="true" className="shrink-0 text-fg-subtle" />
        <input
          data-autofocus
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={optionId(activeIndex)}
          aria-label={t('Rechercher dans les conversations')}
          placeholder={t('Rechercher dans les conversations…')}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActiveIndex(0)
            setVisibleCount(PAGE_SIZE)
          }}
          onKeyDown={handleKeyDown}
          className="h-9 min-w-0 flex-1 bg-transparent text-base text-fg outline-none focus-visible:outline-none placeholder:text-fg-subtle"
        />
        <IconButton label={t('Fermer la recherche')} size="sm" tooltip={false} onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </IconButton>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        <ul id={listId} role="listbox" aria-label={t('Résultats')}>
          <li
            id={optionId(0)}
            role="option"
            aria-selected={activeIndex === 0}
            className={optionClass(0)}
            onClick={() => select(0)}
            onMouseMove={() => setActiveIndex(0)}
          >
            <SquarePen size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-fg-muted" />
            <span className="text-sm font-medium text-fg">{t('Nouvelle conversation')}</span>
          </li>
          {visibleResults.length > 0 && (
            <li role="presentation" className="px-3 pb-1 pt-3 text-xs font-medium text-fg-subtle">
              {searching ? `${results.length} ${t(results.length > 1 ? 'résultats' : 'résultat')}` : t('Récentes')}
            </li>
          )}
          {visibleResults.map(({ conversation, titleMatch, snippet }, resultIndex) => {
            const index = resultIndex + 1
            return (
              <li
                key={conversation.id}
                id={optionId(index)}
                role="option"
                aria-selected={activeIndex === index}
                className={optionClass(index)}
                onClick={() => select(index)}
                onMouseMove={() => setActiveIndex(index)}
              >
                {conversation.archived ? (
                  <Archive size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-fg-subtle" />
                ) : (
                  <MessageSquare size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-fg-subtle" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="truncate text-sm font-medium text-fg">
                      <Highlight text={conversation.title} match={titleMatch} />
                    </span>
                    <span className="ml-auto shrink-0 text-xs text-fg-subtle">
                      {formatMessageTime(conversation.updatedAt)}
                    </span>
                  </span>
                  {snippet && (
                    <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-fg-muted">
                      <Highlight text={snippet.text} match={snippet} />
                    </span>
                  )}
                </span>
              </li>
            )
          })}
        </ul>

        {searching && results.length === 0 && (
          <p className="px-3 py-8 text-center text-sm text-fg-muted">
            {t('Aucune conversation ne correspond à « {query} ».', { query: query.trim() })}
          </p>
        )}
        {results.length > visibleCount && (
          <button
            type="button"
            onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
            className="mx-auto mt-2 block rounded-lg px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary-soft"
          >
            {t('Afficher plus de résultats')}
          </button>
        )}
        <p className="px-3 pb-1 pt-3 text-xs text-fg-subtle">
          {t('Recherche dans les conversations enregistrées sur cet appareil.')}
        </p>
      </div>
    </div>
  )
}

export default function SearchDialog() {
  const t = useT()
  const open = useUi((state) => state.searchOpen)
  const setSearchOpen = useUi((state) => state.setSearchOpen)
  const close = () => setSearchOpen(false)

  return (
    <Dialog
      open={open}
      onClose={close}
      title={t('Rechercher dans les conversations')}
      hideTitle
      size="lg"
      className="h-[min(85dvh,36rem)] sm:max-w-2xl"
      bodyClassName="flex flex-col p-0"
    >
      {open && <SearchPanel onClose={close} />}
    </Dialog>
  )
}
