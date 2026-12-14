import { ArrowRight, FileText } from 'lucide-react'
import { useId } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { articleHeading } from '../../lib/articleHeading.js'
import { useT } from '../../lib/i18n.js'
import { SHOW_ANSWER_NOTICES } from '../../services/config.js'

const relevanceLabels = {
  high: 'Pertinence élevée',
  medium: 'Pertinence moyenne',
  low: 'Pertinence faible',
}

export default function ArticleItem({ article }) {
  const t = useT()
  const location = useLocation()
  const headingId = useId()
  return (
    <article className="group relative -mx-3 rounded-xl px-3 py-6 transition-colors hover:bg-hover active:bg-surface-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-medium text-fg-muted">
            <FileText size={14} aria-hidden="true" />
            {article.document ?? article.document_title}
            {article.chapter ? ` · ${article.chapter}` : ''}
          </p>
          <h2 id={headingId} className="mt-1.5 font-heading text-lg font-semibold text-fg">
            {articleHeading(article, t('Article'))}
          </h2>
          {SHOW_ANSWER_NOTICES && article.applicability_note && (
            <p className="mt-2 text-sm leading-6 text-warning">{article.applicability_note}</p>
          )}
          <p className="legal-text mt-2 line-clamp-3 text-fg">
            {article.content}
          </p>
        </div>
        <span className="w-fit shrink-0 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-fg">
          {t(relevanceLabels[article.relevance] ?? 'Source à consulter')}
        </span>
      </div>
      <Link
        to={`/base-juridique/${encodeURIComponent(article.id)}`}
        // The article's « Retour à la recherche » comes back to these results.
        state={{ from: `${location.pathname}${location.search}` }}
        aria-describedby={headingId}
        // Covers the card: touching the text of the article opens it.
        className="tap mt-3 gap-1 text-sm font-semibold text-link after:absolute after:inset-0 after:rounded-xl group-hover:underline"
      >
        {t('Lire l’article')}
        <ArrowRight size={15} aria-hidden="true" />
      </Link>
    </article>
  )
}
