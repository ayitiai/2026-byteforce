import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useT } from '../../lib/i18n.js'

const relevanceLabels = {
  high: 'Pertinence élevée',
  medium: 'Pertinence moyenne',
  low: 'Pertinence faible',
}

export default function QualificationCard({ qualification, index }) {
  const t = useT()
  const { name, relevance, sources = [] } = qualification

  return (
    <article className="rounded-xl border border-line bg-surface p-5 ">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
            {t('Qualification potentielle {number}', { number: index + 1 })}
          </p>
          <h3 className="mt-1 font-semibold text-fg">{name}</h3>
        </div>
        <span className="w-fit rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-fg">
          {t(relevanceLabels[relevance] ?? 'Pertinence à vérifier')}
        </span>
      </div>
      {sources.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-2">
          {sources.map((source) => (
            <li key={`${source.document}-${source.article}-${source.article_id}`}>
              <Link
                to={`/base-juridique/${encodeURIComponent(source.article_id)}`}
                className="inline-flex items-center gap-1 rounded-lg border border-primary/20 bg-primary-soft px-3 py-2 text-sm font-medium text-link hover:bg-primary-soft"
              >
                {source.document}, {t('article')} {source.article}
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-fg-muted">
          {t('Aucune source n’est associée à cette qualification.')}
        </p>
      )}
    </article>
  )
}
