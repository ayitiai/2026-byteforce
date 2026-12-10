import { BookOpen, Check, ChevronDown, ClipboardCopy } from 'lucide-react'
import { useState } from 'react'
import { formatReferences } from '../../lib/citations.js'
import { corpusLabel } from '../../lib/corpora.js'
import { cx } from '../../lib/cx.js'
import { useT } from '../../lib/i18n.js'
import { useCorpora } from '../../stores/corpora.store.js'
import { toast } from '../../stores/toast.store.js'
import CitationCard from './CitationCard.jsx'

function CopyReferencesButton({ sources }) {
  const t = useT()
  const corpora = useCorpora((state) => state.corpora)
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(formatReferences(sources, { corpusName: (id) => t(corpusLabel(id, corpora)) }))
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch (error) {
      console.error('Impossible de copier les références.', error)
      toast({ tone: 'warning', title: t('Copie indisponible'), description: t('Ce navigateur n’autorise pas la copie automatique.') })
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="tap gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium text-fg-muted hover:bg-hover hover:text-fg"
    >
      {copied ? <Check size={13} aria-hidden="true" /> : <ClipboardCopy size={13} aria-hidden="true" />}
      {t(copied ? 'Références copiées' : 'Copier les références')}
    </button>
  )
}

/** Citations exactly as returned by the service; never generated client-side. */
export default function LegalSources({ sources = [], saveConversationId }) {
  const [open, setOpen] = useState(true)
  const t = useT()
  if (!sources.length) return null

  return (
    <section className="mt-5 border-t border-line pt-4" aria-label={t('Sources juridiques')}>
      <h3 className="mb-2 text-base font-semibold text-fg">{t('Textes cités')}</h3>
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="tap gap-1.5 rounded-full border border-line px-3 py-1 text-sm font-medium text-fg-muted hover:bg-hover hover:text-fg"
        >
          <BookOpen size={13} aria-hidden="true" />
          {sources.length} {t(sources.length > 1 ? 'sources' : 'source')}
          <ChevronDown size={13} aria-hidden="true" className={cx('transition-transform', open && 'rotate-180')} />
        </button>
        <CopyReferencesButton sources={sources} />
      </div>
      {open && (
        <ol className="mt-2 grid animate-fade-in gap-2">
          {sources.map((source, index) => (
            <li key={source.id ?? source.source_id ?? index}>
              <CitationCard citation={source} index={index} saveConversationId={saveConversationId} />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
