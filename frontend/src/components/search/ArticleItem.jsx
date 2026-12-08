import { ArrowUpRight, FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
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
  return (
    <article className="rounded-xl border border-line bg-surface p-5 shadow-sm transition hover:border-primary/30 hover:shadow-md">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs font-medium text-fg-muted">
            <FileText size={14} aria-hidden="true" />
            {article.document ?? article.document_title}
            {article.chapter ? ` · ${article.chapter}` : ''}
          </p>
          <h2 className="mt-2 font-semibold text-fg">
            {articleHeading(article, t('Article'))}
          </h2>
          {SHOW_ANSWER_NOTICES && article.applicability_note && (
            <p className="mt-2 text-xs leading-5 text-fg-subtle">{article.applicability_note}</p>
          )}
          <p className="mt-2 line-clamp-3 text-sm leading-6 text-fg-muted">
            {article.content}
          </p>
        </div>
        <span className="w-fit shrink-0 rounded-full bg-info/10 px-3 py-1 text-xs font-medium text-fg">
          {t(relevanceLabels[article.relevance] ?? 'Source à consulter')}
        </span>
      </div>
      <Link
        to={`/base-juridique/${encodeURIComponent(article.id)}`}
        className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
      >
        {t('Consulter la source')}
        <ArrowUpRight size={15} aria-hidden="true" />
      </Link>
    </article>
  )
}
