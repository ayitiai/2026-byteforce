import { Bookmark, CalendarDays, ExternalLink, FileSearch, Landmark, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { documentUrl, formatCitationDate, normalizeCitation } from '../../lib/citations.js'
import { useT } from '../../lib/i18n.js'
import { jurisdictionLabel } from '../../lib/jurisdictions.js'
import { SHOW_ANSWER_NOTICES } from '../../services/config.js'
import { sourceItem, useLibrary } from '../../stores/library.store.js'
import Badge from '../ui/Badge.jsx'
import IconButton from '../ui/IconButton.jsx'
import { CorpusBadge, DocumentVersionBadge, LegalStatusBadge } from './LegalBadges.jsx'
import SourcePreview from './SourcePreview.jsx'

function SaveSourceButton({ citation, conversationId }) {
  const t = useT()
  const item = sourceItem({ conversationId, citation })
  const saved = useLibrary((state) => state.items.some(({ key }) => key === item.key))
  const toggleItem = useLibrary((state) => state.toggleItem)
  return (
    <IconButton
      label={t(saved ? 'Retirer de la bibliothèque' : 'Enregistrer dans la bibliothèque')}
      size="sm"
      active={saved}
      aria-pressed={saved}
      className="shrink-0"
      onClick={() => toggleItem(item)}
    >
      <Bookmark size={15} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
    </IconButton>
  )
}

/** One legal reference exactly as returned by the service; missing fields are omitted. */
export default function CitationCard({ citation, index, saveConversationId }) {
  const t = useT()
  const [detailsOpen, setDetailsOpen] = useState(false)
  const c = normalizeCitation(citation)
  const href = documentUrl(citation)
  const location = [c.chapter, c.section, c.page && `${t('p.')} ${c.page}`].filter(Boolean).join(' · ')

  return (
    <article className="flex gap-3 rounded-2xl border border-line bg-surface p-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-semibold text-fg-muted">
        {index + 1}
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <h4 className="font-medium text-fg">
          {c.document || t('Document non précisé')}
          {c.article && <span className="text-fg-muted"> · {t('Art.')} {c.article}</span>}
        </h4>
        {c.title && <p className="text-xs text-fg-muted">{c.title}</p>}
        {location && <p className="text-xs text-fg-muted">{location}</p>}
        {(c.jurisdiction || c.date) && (
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-fg-muted">
            {c.jurisdiction && (
              <span className="inline-flex items-center gap-1">
                <Landmark size={12} aria-hidden="true" /> {jurisdictionLabel(c.jurisdiction)}
              </span>
            )}
            {c.date && (
              <span className="inline-flex items-center gap-1">
                <CalendarDays size={12} aria-hidden="true" /> {formatCitationDate(c.date)}
              </span>
            )}
          </p>
        )}
        {c.excerpt && (
          <blockquote className="mt-1.5 border-l-2 border-line-strong pl-2.5 text-xs leading-relaxed text-fg-muted">
            {c.quoteType === 'paraphrase' && <span className="font-medium not-italic text-fg-subtle">{t('Reformulation')} : </span>}
            {c.excerpt}
          </blockquote>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <CorpusBadge corpusId={c.corpusId} />
          <DocumentVersionBadge version={c.version} />
          <LegalStatusBadge status={c.legalStatus} />
          {c.verified ? (
            <Badge tone="success"><ShieldCheck size={11} aria-hidden="true" /> {t('Vérifiée par le service')}</Badge>
          ) : SHOW_ANSWER_NOTICES ? (
            <Badge tone="warning">{t('Non vérifiée')}</Badge>
          ) : null}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setDetailsOpen(true)}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            <FileSearch size={12} aria-hidden="true" /> {t('Détails de la source')}
          </button>
          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              {t('Consulter la source')} <ExternalLink size={11} aria-hidden="true" />
            </a>
          ) : (
            <span className="text-xs text-fg-subtle">{t('Lien de la source non fourni')}</span>
          )}
        </div>
      </div>
      {saveConversationId && <SaveSourceButton citation={citation} conversationId={saveConversationId} />}
      {detailsOpen && <SourcePreview citation={citation} open onClose={() => setDetailsOpen(false)} />}
    </article>
  )
}
