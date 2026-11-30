import { useEffect, useState } from 'react'
import { BookOpen, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useT } from '../lib/i18n.js'
import ArticleItem from '../components/search/ArticleItem.jsx'
import LegalSourcesOverview from '../components/search/LegalSourcesOverview.jsx'
import { searchArticles } from '../services/api.js'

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
        <p className="text-sm font-semibold uppercase tracking-wide text-brand">
          {t('Corpus juridique')}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-navy">
          {t('Base juridique')}
        </h1>
        <p className="mt-3 max-w-2xl leading-7 text-slate-600">
          {t('Recherchez un mot-clé pour parcourir les textes disponibles et consulter les références originales.')}
        </p>
      </header>

      <LegalSourcesOverview />

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row"
        role="search"
      >
        <label className="sr-only" htmlFor="article-search">
          {t('Rechercher dans les articles')}
        </label>
        <div className="relative min-w-0 flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="article-search"
            type="search"
            value={searchInput}
            onChange={(event) =>
              setDraft({ query, value: event.target.value })
            }
            placeholder={t('Ex. : vol, propriété, contrat…')}
            className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-3 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-blue-600"
        >
          {t('Rechercher')}
        </button>
      </form>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label
          htmlFor="document-filter"
          className="text-sm font-medium text-slate-700"
        >
          {t('Filtrer par document')}
        </label>
        <select
          id="document-filter"
          value={documentFilter}
          onChange={(event) => setDocumentFilter(event.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">{t('Tous les documents')}</option>
          {DOCUMENT_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>{label}{NOT_INDEXED_LABELS[value] ? ' — recherche IA non disponible' : ''}</option>
          ))}
        </select>
      </div>

      {!query.trim() && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <BookOpen className="mx-auto text-info" size={28} aria-hidden="true" />
          <h2 className="mt-3 font-semibold text-navy">
            {t('Explorez les textes disponibles')}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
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
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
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
      <p role="status" className="rounded-xl bg-white p-5 text-sm text-slate-600">
        {t('Recherche des textes en cours…')}
      </p>
    )
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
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
      <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
        {t('Aucun article trouvé dans le corpus disponible.')}
      </p>
    )
  }

  return (
    <section aria-label={t('Résultats de recherche')} className="space-y-3">
      <p className="text-sm text-slate-500">
        {filteredArticles.length}{' '}
        {t(filteredArticles.length === 1 ? 'résultat' : 'résultats')} {t('pour')} « {query} »
      </p>
      {filteredArticles.map((article) => (
        <ArticleItem key={article.id} article={article} />
      ))}
    </section>
  )
}
