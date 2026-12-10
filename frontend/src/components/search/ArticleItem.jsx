import { ArrowUpRight, FileText } from 'lucide-react'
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
  return (
    <article className="rounded-xl border border-line bg-surface p-5 transition hover:border-primary/30 ">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-medium text-fg-muted">
            <FileText size={14} aria-hidden="true" />
            {article.document ?? article.document_title}
            {article.chapter ? ` · ${article.chapter}` : ''}
          </p>
          <h2 className="mt-2 font-semibold text-fg">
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
        className="tap mt-3 gap-1 text-sm font-semibold text-link hover:underline"
      >
        {t('Lire l’article')}
        <ArrowUpRight size={15} aria-hidden="true" />
      </Link>
    </article>
  )
}
