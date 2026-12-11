import { useEffect, useState } from 'react'
import { AlertCircle, AlertTriangle, ArrowLeft, BookOpen, Copy, ExternalLink } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { safeExternalUrl } from '../lib/citations.js'
import { articleHeading } from '../lib/articleHeading.js'
import { useT } from '../lib/i18n.js'
import { SHOW_ANSWER_NOTICES } from '../services/config.js'
import LegalDisclaimer from '../components/layout/LegalDisclaimer.jsx'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { explainText, getArticle } from '../services/api.js'

export default function ArticlePage() {
  const t = useT()
  const { id } = useParams()
  const { state } = useLocation()
  const backTo = typeof state?.from === 'string' && state.from.startsWith('/base-juridique') ? state.from : '/base-juridique'
  const [articleState, setArticleState] = useState({
    id,
    article: null,
    loading: true,
    error: '',
  })
  const [explanationState, setExplanationState] = useState({ id, value: '' })
  const [explainErrorState, setExplainErrorState] = useState({ id, value: '' })
  const [explainingId, setExplainingId] = useState(null)
  const [copiedId, setCopiedId] = useState(null)
  const article = articleState.id === id ? articleState.article : null
  const loading = articleState.id !== id || articleState.loading
  const error = articleState.id === id ? articleState.error : ''
  const explanation =
    explanationState.id === id ? explanationState.value : ''
  const explainError =
    explainErrorState.id === id ? explainErrorState.value : ''
  const explaining = explainingId === id
  const copied = copiedId === id
  useDocumentTitle(article ? `${articleHeading(article, t('Article'))}, ${article.document_title}` : t('Recherche juridique'))
  // « Texte officiel » is only claimed for a text the service has verified.
  const verified = article?.verified === true || article?.verification_status === 'verified'

  useEffect(() => {
    let active = true

    getArticle(id)
      .then((data) => {
        if (active) {
          setArticleState({
            id,
            article: data,
            loading: false,
            error: data
              ? ''
              : 'Cet article est introuvable dans les textes disponibles.',
          })
        }
      })
      .catch((requestError) => {
        if (active) {
          setArticleState({
            id,
            article: null,
            loading: false,
            error:
              requestError instanceof Error
                ? requestError.message
                : "Impossible de charger l'article.",
          })
        }
      })

    return () => {
      active = false
    }
  }, [id])

  async function handleExplain() {
    if (!article || explaining) return
    setExplainingId(id)
    setExplainErrorState({ id, value: '' })
    try {
      const response = await explainText(article.content)
      setExplanationState({ id, value: response.explanation })
    } catch (requestError) {
      setExplainErrorState({
        id,
        value:
          requestError instanceof Error
            ? requestError.message
            : "L'explication n'a pas pu être générée.",
      })
    } finally {
      setExplainingId(null)
    }
  }

  async function handleCopyReference() {
    if (!article) return
    try {
      await navigator.clipboard.writeText(
        `${article.document_title}, ${articleHeading(article)}`,
      )
      setCopiedId(id)
      window.setTimeout(() => setCopiedId(null), 2000)
    } catch {
      setExplainErrorState({
        id,
        value: 'La référence ne peut pas être copiée depuis ce navigateur.',
      })
    }
  }

  if (loading) {
    return (
      <p role="status" className="mx-auto max-w-3xl rounded-xl bg-surface p-5 text-sm text-fg-muted">
        {t('Chargement de l’article…')}
      </p>
    )
  }

  if (error || !article) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
          {t(error || 'Article introuvable.')}
        </p>
        <Link to={backTo} className="tap gap-2 text-sm font-semibold text-link hover:underline">
          <ArrowLeft size={16} aria-hidden="true" />
          {t('Retour à la recherche')}
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to={backTo} className="tap gap-2 text-sm font-semibold text-link hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        {t('Retour à la recherche')}
      </Link>

      <article className="space-y-5">
        <header className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
          <p className="flex items-center gap-2 text-sm text-fg">
            <BookOpen size={16} aria-hidden="true" />
            {article.document_title}
            {article.chapter ? ` · ${article.chapter}` : ''}
          </p>
          {/* The shell header already holds the page's h1. */}
          <h2 className="mt-3 text-2xl font-bold sm:text-3xl">
            {articleHeading(article, t('Article'))}
          </h2>
        </header>

        {SHOW_ANSWER_NOTICES && article.applicability_note && (
          <p role="note" className="flex gap-2 rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm leading-6 text-fg">
            <AlertTriangle size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-warning" />
            <span>{article.applicability_note}</span>
          </p>
        )}

        <section
          aria-labelledby="official-text-heading"
          className="rounded-2xl border border-line bg-surface p-5 sm:p-7"
        >
          <h3
            id="official-text-heading"
            className="text-sm font-semibold uppercase tracking-wide text-fg-muted"
          >
            {t(verified ? 'Texte officiel' : 'Texte disponible — non vérifié')}
          </h3>
          <blockquote className="mt-4 border-l-4 border-primary pl-4 legal-text text-fg">
            {article.content}
          </blockquote>
        </section>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <button
            type="button"
            onClick={handleExplain}
            disabled={explaining}
            className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50"
          >
            {t(explaining ? 'Explication en cours…' : 'Expliquer simplement')}
          </button>
          {safeExternalUrl(article.file_url) ? (
            <a
              href={safeExternalUrl(article.file_url)}
              download
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-line-strong px-4 py-3 text-sm font-semibold text-fg hover:bg-hover"
            >
              {t('Télécharger le document source')}
              <ExternalLink size={15} aria-hidden="true" />
            </a>
          ) : (
            <span className="inline-flex items-center rounded-xl border border-line px-4 py-3 text-sm text-fg-muted">
              {t('Document source non fourni')}
            </span>
          )}
          <button
            type="button"
            onClick={handleCopyReference}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-line-strong px-4 py-3 text-sm font-semibold text-fg hover:bg-hover"
          >
            <Copy size={15} aria-hidden="true" />
            {t(copied ? 'Référence copiée' : 'Copier la référence')}
          </button>
        </div>

        {explainError && (
          <p role="alert" className="flex gap-2 rounded-lg bg-danger-soft p-3 text-sm text-danger">
            <AlertCircle size={17} className="shrink-0" aria-hidden="true" />
            {t(explainError)}
          </p>
        )}

        {explanation && (
          <section className="rounded-2xl border border-primary/20 bg-primary-soft p-5 sm:p-6">
            <span className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
              {t('Explication générée par l’IA')}
            </span>
            <p className="mt-2 text-sm leading-6 text-fg">{explanation}</p>
          </section>
        )}
      </article>

      <LegalDisclaimer />
    </div>
  )
}