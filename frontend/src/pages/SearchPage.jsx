import { useEffect, useState } from 'react'
import { BookOpen, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useT } from '../lib/i18n.js'
import ArticleItem from '../components/search/ArticleItem.jsx'
import LegalSourcesOverview from '../components/search/LegalSourcesOverview.jsx'
import { searchArticles } from '../services/api.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

const DOCUMENT_OPTIONS = [
  { value: 'constitution', label: 'Constitution' },
  { value: 'penal', label: 'Code pénal' },
  { value: 'civil', label: 'Code civil' },
  { value: 'fiscal', label: 'Code fiscal' },
  { value: 'customs', label: 'Code des douanes' },
]
const DOCUMENT_CORPORA = { constitution: ['CONSTITUTIONAL_RAG'], penal: ['PENAL_RAG'] }
const NOT_INDEXED_LABELS = { civil: 'Code civil', fiscal: 'Code fiscal', customs: 'Code des douanes' }

export default function SearchPage() {
  const t = useT()
  useDocumentTitle(t('Base juridique'))
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const [draft, setDraft] = useState({ query, value: query })
  const searchInput = draft.query === query ? draft.value : query
  const [documentFilter, setDocumentFilter] = useState('all')

  function handleSubmit(event) {
    event.preventDefault()
    const nextQuery = searchInput.trim()
    setSearchParams(nextQuery ? { q: nextQuery } : {})
  }

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">
          {t('Corpus juridique')}
        </p>
        {/* The shell header already holds the page's h1. */}
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-fg">
          {t('Base juridique')}
        </h2>
        <p className="mt-3 max-w-2xl leading-7 text-fg-muted">
          {t('Recherchez un mot-clé pour parcourir les textes disponibles et consulter les références originales.')}
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm sm:flex-row"
        role="search"
      >
        <label className="sr-only" htmlFor="article-search">
          {t('Rechercher dans les articles')}
        </label>
        <div className="relative min-w-0 flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle"
            aria-hidden="true"
          />
          <input
            id="article-search"
            type="search"
            value={searchInput}
            onChange={(event) =>
              setDraft({ query, value: event.target.value })
            }
            placeholder={t('Ex. : vol, liberté d’expression, élections…')}
            className="w-full rounded-xl border border-line-strong py-3 pl-10 pr-3 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary hover:bg-primary-hover"
        >
          {t('Rechercher')}
        </button>
      </form>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label
          htmlFor="document-filter"
          className="text-sm font-medium text-fg"
        >
          {t('Filtrer par document')}
        </label>
        <select
          id="document-filter"
          value={documentFilter}
          onChange={(event) => setDocumentFilter(event.target.value)}
          className="rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm"
        >
          <option value="all">{t('Tous les documents')}</option>
          {DOCUMENT_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>{label}{NOT_INDEXED_LABELS[value] ? ' — recherche IA non disponible' : ''}</option>
          ))}
        </select>
      </div>

      {!query.trim() && (
        <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center">
          <BookOpen className="mx-auto text-primary" size={28} aria-hidden="true" />
          <h2 className="mt-3 font-semibold text-fg">
            {t('Explorez les textes disponibles')}
          </h2>
          <p className="mt-2 text-sm text-fg-muted">
            {t('Saisissez un mot-clé, puis validez avec Entrée ou le bouton de recherche.')}
          </p>
        </div>
      )}
      {query.trim() && (
        <SearchResults
          key={`${query}:${documentFilter}`}
          query={query}
          documentFilter={documentFilter}
        />
      )}

      {/* Source details come after the search, the page's main action. */}
      <LegalSourcesOverview />
    </div>
  )
}

function SearchResults({ query, documentFilter }) {
  const t = useT()
  const [articles, setArticles] = useState([])
  const [loading, setLoading] = useState(Boolean(query.trim()))
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (documentFilter !== 'all' && !DOCUMENT_CORPORA[documentFilter]) return undefined
    let active = true
    const corpora = DOCUMENT_CORPORA[documentFilter] ?? []
    searchArticles(query, { jurisdiction: 'HT', corpora })
      .then((data) => {
        if (!Array.isArray(data)) {
          throw new Error('La réponse de recherche est dans un format inattendu.')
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
  }, [attempt, documentFilter, query, t])

  if (NOT_INDEXED_LABELS[documentFilter]) {
    return (
      <div className="rounded-xl border border-warning/30 bg-warning-soft p-5 text-sm text-fg">
        <p className="font-semibold">{NOT_INDEXED_LABELS[documentFilter]} : consultation documentaire</p>
        <p className="mt-2 leading-6">Ce texte n’est pas actuellement indexé pour la recherche IA. Consultez la notice, le statut et la source primaire dans la bibliothèque des ressources.</p>
        <Link to="/ressources" className="mt-3 inline-flex font-semibold underline">Consulter les documents et leurs sources</Link>
      </div>
    )
  }

  const filteredArticles =
    documentFilter === 'all'
      ? articles
      : articles.filter((article) =>
          (article.document ?? article.document_title)
            ?.toLocaleLowerCase()
            .includes(DOCUMENT_OPTIONS.find(({ value }) => value === documentFilter)?.label.toLocaleLowerCase() ?? ''),
        )

  if (loading) {
    return (
      <p role="status" className="rounded-xl bg-surface p-5 text-sm text-fg-muted">
        {t('Recherche des textes en cours…')}
      </p>
    )
  }

  if (error) {
    return (
      <div className="rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
        <p role="alert">{t(error)}</p>
        <button
          type="button"
          onClick={() => {
            setError('')
            setLoading(true)
            setAttempt((current) => current + 1)
          }}
          className="mt-3 font-semibold underline"
        >
          {t('Réessayer')}
        </button>
      </div>
    )
  }

  if (filteredArticles.length === 0) {
    return (
      <p className="rounded-xl border border-line bg-surface p-5 text-sm text-fg-muted">
        {t('Aucun article trouvé dans le corpus disponible.')}
      </p>
    )
  }

  return (
    <section aria-label={t('Résultats de recherche')} className="space-y-3">
      <p className="text-sm text-fg-muted">
        {filteredArticles.length}{' '}
        {t(filteredArticles.length === 1 ? 'résultat' : 'résultats')} {t('pour')} « {query} »
      </p>
      {filteredArticles.map((article) => (
        <ArticleItem key={article.id} article={article} />
      ))}
    </section>
  )
}
