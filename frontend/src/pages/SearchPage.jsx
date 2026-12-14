import { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { translateError, useT } from '../lib/i18n.js'
import ArticleItem from '../components/search/ArticleItem.jsx'
import LegalSourcesOverview from '../components/search/LegalSourcesOverview.jsx'
import { searchArticles } from '../services/api.js'
import { useElapsedSeconds } from '../hooks/useElapsedSeconds.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

// `corpora`: what the search service can filter on. A text without it is only
// consultable in « Textes et ressources ».
const DOCUMENTS = [
  { value: 'constitution', label: 'Constitution', corpora: ['CONSTITUTIONAL_RAG'] },
  { value: 'penal', label: 'Code pénal', corpora: ['PENAL_RAG'] },
  { value: 'civil', label: 'Code civil' },
  { value: 'fiscal', label: 'Code fiscal' },
  { value: 'customs', label: 'Code des douanes' },
]
const EXAMPLES = ['vol', 'liberté d’expression', 'élections']

export default function SearchPage() {
  const t = useT()
  useDocumentTitle(t('Recherche juridique'))
  // The query and the filter live in the URL, so « Retour à la recherche » and
  // the browser's Back button find the same results again.
  const [searchParams, setSearchParams] = useSearchParams()
  const query = (searchParams.get('q') ?? '').trim()
  const documentFilter = DOCUMENTS.some(({ value }) => value === searchParams.get('texte')) ? searchParams.get('texte') : 'all'
  const [draft, setDraft] = useState({ query, value: query })
  const inputRef = useRef(null)
  const searchInput = draft.query === query ? draft.value : query

  function show(nextQuery, nextFilter) {
    const next = {}
    if (nextQuery) next.q = nextQuery
    if (nextFilter !== 'all') next.texte = nextFilter
    setSearchParams(next)
  }

  function handleSubmit(event) {
    event.preventDefault()
    const text = searchInput.trim()
    // Nothing typed: lead to the field rather than do nothing.
    if (!text) inputRef.current?.focus()
    if (text || query) show(text, documentFilter)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* The shell header already holds the page's h1. */}
      <p className="ed-lead text-fg">
        {t('Cherchez un mot dans la Constitution et le Code pénal haïtiens, puis lisez l’article complet.')}
      </p>

      <form onSubmit={handleSubmit} className="space-y-3" role="search">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="sr-only" htmlFor="article-search">{t('Rechercher dans les articles')}</label>
          <div className="relative min-w-0 flex-1">
            <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
            <input
              ref={inputRef}
              id="article-search"
              type="search"
              value={searchInput}
              onChange={(event) => setDraft({ query, value: event.target.value })}
              placeholder={t('Ex. : vol, liberté d’expression, élections…')}
              className="field h-13! w-full pl-10! text-base!"
            />
          </div>
          <button type="submit" className="btn btn-primary">
            {t('Rechercher')}
          </button>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label htmlFor="document-filter" className="text-sm font-medium text-fg">{t('Filtrer par document')}</label>
          <select
            id="document-filter"
            value={documentFilter}
            onChange={(event) => show(query, event.target.value)}
            className="field sm:w-auto"
          >
            <option value="all">{t('Tous les documents')}</option>
            <optgroup label={t('Recherche dans le texte')}>
              {DOCUMENTS.filter(({ corpora }) => corpora).map(({ value, label }) => <option key={value} value={value}>{t(label)}</option>)}
            </optgroup>
            <optgroup label={t('Consultation seulement')}>
              {DOCUMENTS.filter(({ corpora }) => !corpora).map(({ value, label }) => <option key={value} value={value}>{t(label)}</option>)}
            </optgroup>
          </select>
        </div>
      </form>

      <Results query={query} documentFilter={documentFilter} onExample={(example) => show(example, documentFilter)} onAllTexts={() => show(query, 'all')} />

      {/* Where the texts come from: only before a search, so results stay alone. */}
      {!query && <LegalSourcesOverview />}
    </div>
  )
}

function Results({ query, documentFilter, onExample, onAllTexts }) {
  const t = useT()
  const selected = DOCUMENTS.find(({ value }) => value === documentFilter)

  if (selected && !selected.corpora) {
    return (
      <div role="status" className="rounded-xl border border-warning/30 bg-warning-soft p-5 text-sm leading-6 text-fg">
        <p className="font-semibold">{t('{document} : consultation seulement', { document: t(selected.label) })}</p>
        <p className="mt-1.5">{t('La recherche par mot ne couvre pas encore ce texte. Vous pouvez le lire, avec son statut et sa source, dans « Textes et ressources ».')}</p>
        <Link to="/ressources" className="tap mt-2 font-semibold text-link hover:underline">{t('Voir les textes haïtiens')}</Link>
      </div>
    )
  }

  if (!query) {
    return (
      <div>
        <p className="text-sm font-medium text-fg-muted">{t('Essayez par exemple')}</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {EXAMPLES.map((example) => (
            <li key={example}>
              <button
                type="button"
                onClick={() => onExample(example)}
                className="min-h-9 rounded-full border border-line-strong bg-surface px-4 text-sm font-medium text-fg hover:bg-hover pointer-coarse:min-h-11"
              >
                {example}
              </button>
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return <SearchResults key={`${query}:${documentFilter}`} query={query} selected={selected} onAllTexts={onAllTexts} />
}

const SLOW_AFTER_SECONDS = 4

/** The service may be asleep: after a few seconds, say the wait is normal. */
function SearchWait() {
  const t = useT()
  const slow = useElapsedSeconds() >= SLOW_AFTER_SECONDS
  return (
    <div className="space-y-3">
      <div role="status" className="text-sm leading-6 text-fg-muted">
        <p>{t('Recherche des textes en cours…')}</p>
        {slow && <p>{t('La première recherche peut prendre plus de temps. Merci de patienter.')}</p>}
      </div>
      {[0, 1, 2].map((item) => <div key={item} aria-hidden="true" className="h-32 animate-pulse rounded-xl bg-surface-2 motion-reduce:animate-none" />)}
    </div>
  )
}

function SearchResults({ query, selected, onAllTexts }) {
  const t = useT()
  const [articles, setArticles] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    searchArticles(query, { jurisdiction: 'HT', corpora: selected?.corpora ?? [] })
      .then((data) => {
        if (!Array.isArray(data)) {
          throw new Error('Le service a donné une réponse illisible. Réessayez.')
        }
        if (active) setArticles(data)
      })
      .catch((requestError) => {
        if (active) {
          setArticles([])
          setError(
            requestError instanceof Error
              ? requestError.message
              : t('La recherche a échoué. Réessayez.'),
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [attempt, selected, query, t])

  if (loading) {
    return <SearchWait />
  }

  if (error) {
    return (
      <div className="rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
        <p role="alert">{translateError(t, error)}</p>
        <button
          type="button"
          onClick={() => {
            setError('')
            setLoading(true)
            setAttempt((current) => current + 1)
          }}
          className="tap mt-2 font-semibold underline"
        >
          {t('Réessayer')}
        </button>
      </div>
    )
  }

  const filteredArticles = selected
    ? articles.filter((article) =>
        (article.document ?? article.document_title)?.toLocaleLowerCase().includes(selected.label.toLocaleLowerCase()),
      )
    : articles

  if (filteredArticles.length === 0) {
    return (
      <div role="status" className="rounded-xl border border-line bg-surface p-5 text-sm leading-6 text-fg-muted">
        <p className="font-semibold text-fg">{t('Aucun article trouvé pour « {query} »', { query })}</p>
        <p className="mt-1">{t('Essayez un mot plus simple ou un synonyme. Une absence de résultat ne veut pas dire que la loi n’en parle pas.')}</p>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
          {selected && (
            <button type="button" onClick={onAllTexts} className="tap font-semibold text-link hover:underline">
              {t('Chercher dans tous les documents')}
            </button>
          )}
          <Link to="/ressources" className="tap font-semibold text-link hover:underline">{t('Parcourir les textes haïtiens')}</Link>
        </div>
      </div>
    )
  }

  return (
    <section aria-label={t('Résultats de recherche')}>
      <p role="status" className="text-sm text-fg-muted">
        {filteredArticles.length}{' '}
        {t(filteredArticles.length === 1 ? 'résultat' : 'résultats')} {t('pour')} « {query} »
      </p>
      <div className="mt-3 divide-y divide-line border-t border-line">
        {filteredArticles.map((article) => (
          <ArticleItem key={article.id} article={article} />
        ))}
      </div>
    </section>
  )
}
