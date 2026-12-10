import { Bookmark, ExternalLink, FileSearch, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { documentUrl, formatCitationDate, normalizeCitation } from '../../lib/citations.js'
import { cx } from '../../lib/cx.js'
import { useT } from '../../lib/i18n.js'
import { jurisdictionLabel } from '../../lib/jurisdictions.js'
import { SHOW_ANSWER_NOTICES } from '../../services/config.js'
import { sourceItem, useLibrary } from '../../stores/library.store.js'
import Badge from '../ui/Badge.jsx'
import IconButton from '../ui/IconButton.jsx'
import { LegalStatusBadge } from './LegalBadges.jsx'
import SourcePreview from './SourcePreview.jsx'

function SaveSourceButton({ citation, conversationId }) {
  const t = useT()
  const item = sourceItem({ conversationId, citation })
  const saved = useLibrary((state) => state.items.some(({ key }) => key === item.key))
  const toggleItem = useLibrary((state) => state.toggleItem)
  return (
    <IconButton
      label={t(saved ? 'Retirer de mes enregistrements' : 'Ajouter à mes enregistrements')}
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

// Beyond this length the excerpt is cut to a few lines, with a button to read it all.
const LONG_EXCERPT = 420

/**
 * One legal reference exactly as returned by the service; missing fields are
 * omitted. The article and its text come first; what may weaken it (status,
 * verification) stays visible, the other details open in SourcePreview.
 */
export default function CitationCard({ citation, index, saveConversationId }) {
  const t = useT()
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const c = normalizeCitation(citation)
  const href = documentUrl(citation)
  const long = c.excerpt.length > LONG_EXCERPT
  const location = [
    c.title,
    c.chapter,
    c.section,
    c.page && `${t('p.')} ${c.page}`,
    c.version && `${t('Version')} : ${c.version}`,
    formatCitationDate(c.date),
    c.jurisdiction && jurisdictionLabel(c.jurisdiction),
  ].filter(Boolean).join(' · ')
  const linkClass = 'tap gap-1.5 text-sm font-medium text-link hover:underline'

  return (
    <article className="rounded-2xl border border-line bg-surface p-4 text-sm">
      <header className="flex items-start gap-2">
        <h4 className="min-w-0 flex-1 text-base font-semibold leading-6 text-fg">
          <span className="mr-1.5 text-link">[{index + 1}]</span>
          {c.document || t('Document non précisé')}
          {c.article && <span> · {t('Art.')} {c.article}</span>}
        </h4>
        {saveConversationId && <SaveSourceButton citation={citation} conversationId={saveConversationId} />}
      </header>
      {location && <p className="mt-0.5 text-sm text-fg-muted">{location}</p>}
      {c.excerpt && (
        <blockquote className={cx('mt-3 border-l-2 border-primary pl-3 text-fg', c.quoteType === 'paraphrase' ? 'text-base leading-relaxed' : 'legal-text', long && !expanded && 'line-clamp-6')}>
          {c.quoteType === 'paraphrase' && <span className="font-medium text-fg-muted">{t('Reformulation')} : </span>}
          {c.excerpt}
        </blockquote>
      )}
      {long && (
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)} className={cx('mt-1', linkClass)}>
          {t(expanded ? 'Réduire l’extrait' : 'Lire tout l’extrait')}
        </button>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <LegalStatusBadge status={c.legalStatus} />
        {c.verified ? (
          <Badge tone="success"><ShieldCheck size={11} aria-hidden="true" /> {t('Vérifiée par le service')}</Badge>
        ) : SHOW_ANSWER_NOTICES ? (
          <Badge tone="warning">{t('Non vérifiée')}</Badge>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <button type="button" onClick={() => setDetailsOpen(true)} className={linkClass}>
          <FileSearch size={14} aria-hidden="true" /> {t('Détails de la source')}
        </button>
        {href ? (
          <a href={href} target="_blank" rel="noreferrer noopener" className={linkClass}>
            {t('Consulter la source')} <ExternalLink size={13} aria-hidden="true" />
          </a>
        ) : (
          <span className="text-sm text-fg-muted">{t('Lien de la source non fourni')}</span>
        )}
      </div>
      {detailsOpen && <SourcePreview citation={citation} open onClose={() => setDetailsOpen(false)} />}
    </article>
  )
}
