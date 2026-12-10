import { BookOpenText, ExternalLink, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { documentUrl, formatCitationDate, normalizeCitation } from '../../lib/citations.js'
import { answerLanguage } from '../../lib/engines.js'
import { translateError, useT } from '../../lib/i18n.js'
import { jurisdictionLabel } from '../../lib/jurisdictions.js'
import { explainText } from '../../services/api.js'
import { SHOW_ANSWER_NOTICES } from '../../services/config.js'
import { usePreferences } from '../../stores/preferences.store.js'
import Badge from '../ui/Badge.jsx'
import Button from '../ui/Button.jsx'
import Dialog from '../ui/Dialog.jsx'
import { CorpusBadge, LegalStatusBadge } from './LegalBadges.jsx'

const DOCUMENT_TYPES = {
  constitution: 'Constitution',
  code: 'Code',
  law: 'Loi',
  decree: 'Décret',
  decision: 'Décision de justice',
  treaty: 'Traité ou convention',
}

function Field({ label, children }) {
  if (children === '' || children === null || children === undefined || children === false) return null
  return (
    <div className="grid gap-0.5 py-1.5 sm:grid-cols-[12rem_1fr] sm:gap-3">
      <dt className="text-xs font-medium text-fg-muted">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-fg">{children}</dd>
    </div>
  )
}

/**
 * Detailed explanation of the passage, requested on demand in the answer
 * language. It comes from the grounded RAG (never from the client) and stays
 * visibly separate from the official text above it.
 */
function SourceExplanation({ text, reference }) {
  const t = useT()
  const language = usePreferences((state) => answerLanguage(state.responseLanguage)?.code ?? 'fr')
  const [state, setState] = useState({ status: 'idle', explanation: '', sources: [], error: '' })

  async function explain() {
    setState({ status: 'loading', explanation: '', sources: [], error: '' })
    try {
      const result = await explainText(text, { language, reference })
      const sources = (result?.citations ?? [])
        .map((citation) => normalizeCitation(citation))
        .map((cited) => [cited.document, cited.article && `${t('Art.')} ${cited.article}`].filter(Boolean).join(' · '))
        .filter((label, index, all) => label && all.indexOf(label) === index)
      setState({ status: 'done', explanation: String(result?.explanation ?? ''), sources, error: '' })
    } catch (error) {
      setState({ status: 'error', explanation: '', sources: [], error: error instanceof Error ? error.message : t('L’explication n’a pas pu être générée.') })
    }
  }

  return (
    <section className="mt-4" aria-live="polite">
      {state.status !== 'done' && (
        <Button size="sm" onClick={explain} disabled={state.status === 'loading'}>
          <BookOpenText size={14} aria-hidden="true" />
          {t(state.status === 'loading' ? 'Explication en cours…' : 'Expliquer ce texte en détail')}
        </Button>
      )}
      {state.status === 'error' && (
        <p role="alert" className="mt-2 text-sm text-danger">{translateError(t, state.error)}</p>
      )}
      {state.status === 'done' && (
        <div className="rounded-xl border border-line bg-surface px-3.5 py-3">
          <h3 className="text-xs font-medium text-fg-muted">{t('Explication générée par l’IA')}</h3>
          <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-fg">{state.explanation}</p>
          {state.sources.length > 0 && (
            <p className="mt-2 text-xs text-fg-muted">{t('Textes utilisés :')} {state.sources.join(' ; ')}</p>
          )}
          {SHOW_ANSWER_NOTICES && (
            <p className="mt-2 text-xs text-fg-subtle">
              {t('Explication non vérifiée juridiquement : référez-vous toujours au texte officiel.')}
            </p>
          )}
        </div>
      )}
    </section>
  )
}

/**
 * Full metadata of one source, as sent by the backend. Each date keeps its own
 * label, the excerpt says whether it is a verbatim passage or a paraphrase, and
 * the retrieval score is labeled as technical. The document opens at its page
 * (`#page=N` for PDFs), ready for a future in-app viewer.
 */
export default function SourcePreview({ citation, open, onClose }) {
  const t = useT()
  const c = normalizeCitation(citation)
  const href = documentUrl(citation)
  const excerptLabel = c.quoteType === 'paraphrase'
    ? t('Reformulation du passage (pas le texte officiel)')
    : c.quoteType === 'direct'
      ? t('Citation exacte du document')
      : t('Extrait transmis par le service')

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={[c.document || t('Document non précisé'), c.article && `${t('Art.')} ${c.article}`].filter(Boolean).join(' · ')}
      description={c.title || undefined}
    >
      <div className="flex flex-wrap gap-2">
        <CorpusBadge corpusId={c.corpusId} />
        <LegalStatusBadge status={c.legalStatus} />
        {c.verified ? (
          <Badge tone="success"><ShieldCheck size={11} aria-hidden="true" /> {t('Vérifiée par le service')}</Badge>
        ) : SHOW_ANSWER_NOTICES ? (
          <Badge tone="warning">{t('Non vérifiée')}</Badge>
        ) : null}
      </div>

      {c.excerpt ? (
        <figure className="mt-4">
          <figcaption className="mb-1.5 text-xs font-medium text-fg-muted">{excerptLabel}</figcaption>
          <blockquote
            className={
              c.quoteType === 'paraphrase'
                ? 'rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm italic leading-relaxed text-fg'
                : 'rounded-r-xl border-l-4 border-primary bg-surface-2 px-3.5 py-2.5 legal-text text-fg'
            }
          >
            {c.quoteType === 'paraphrase' ? c.excerpt : `« ${c.excerpt} »`}
          </blockquote>
        </figure>
      ) : null}
      {c.excerpt ? (
        <SourceExplanation key={c.excerpt} text={c.excerpt} reference={[c.document, c.article].filter(Boolean).join(', ')} />
      ) : (
        <p className="mt-4 text-sm text-fg-muted">{t('Aucun extrait n’a été transmis pour cette source.')}</p>
      )}

      <dl className="mt-4 divide-y divide-line">
        <Field label={t('Type de document')}>{c.documentType && t(DOCUMENT_TYPES[c.documentType] ?? c.documentType)}</Field>
        <Field label={t('Juridiction')}>{c.jurisdiction && jurisdictionLabel(c.jurisdiction)}</Field>
        <Field label={t('Article')}>{c.article}</Field>
        <Field label={t('Chapitre')}>{c.chapter}</Field>
        <Field label={t('Section')}>{c.section}</Field>
        <Field label={t('Page')}>{c.page}</Field>
        <Field label={t('Version du texte')}>{c.version}</Field>
        <Field label={t('Date de publication')}>{formatCitationDate(c.publicationDate)}</Field>
        <Field label={t('Date d’entrée en vigueur')}>{formatCitationDate(c.effectiveDate)}</Field>
        <Field label={t('Date de modification')}>{formatCitationDate(c.amendmentDate)}</Field>
        <Field label={t('Date (nature non précisée)')}>{formatCitationDate(c.date)}</Field>
        <Field label={t('Indexé dans JuriPredict le')}>{formatCitationDate(c.indexedAt)}</Field>
        <Field label={t('Référence documentaire')}>{c.reference}</Field>
        <Field label={t('Identifiant du document')}>{c.documentId}</Field>
        <Field label={t('Score de recherche (technique)')}>
          {c.relevanceScore !== null && (
            <>
              <span className="tabular-nums">{c.relevanceScore.toLocaleString('fr', { maximumFractionDigits: 3 })}</span>
              <span className="block text-xs text-fg-muted">
                {t('Proximité calculée par la recherche, pas un degré de certitude juridique.')}
              </span>
            </>
          )}
        </Field>
      </dl>

      <div className="mt-4">
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-link hover:underline"
          >
            {t(c.page ? 'Ouvrir le document à cette page' : 'Ouvrir le document')} <ExternalLink size={13} aria-hidden="true" />
          </a>
        ) : (
          <p className="text-sm text-fg-subtle">{t('Le document complet n’a pas été fourni par le service.')}</p>
        )}
      </div>
    </Dialog>
  )
}
