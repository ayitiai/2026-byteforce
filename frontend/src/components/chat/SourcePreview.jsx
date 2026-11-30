import { ExternalLink, ShieldCheck } from 'lucide-react'
import { documentUrl, formatCitationDate, normalizeCitation } from '../../lib/citations.js'
import { useT } from '../../lib/i18n.js'
import { jurisdictionLabel } from '../../lib/jurisdictions.js'
import Badge from '../ui/Badge.jsx'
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
  if (children === '' || children === null || children === undefined) return null
  return (
    <div className="grid gap-0.5 py-1.5 sm:grid-cols-[12rem_1fr] sm:gap-3">
      <dt className="text-xs font-medium text-fg-muted">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-fg">{children}</dd>
    </div>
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
        ) : (
          <Badge tone="warning">{t('Non vérifiée')}</Badge>
        )}
      </div>

      {c.excerpt ? (
        <figure className="mt-4">
          <figcaption className="mb-1.5 text-xs font-medium text-fg-muted">{excerptLabel}</figcaption>
          <blockquote
            className={
              c.quoteType === 'paraphrase'
                ? 'rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm italic leading-relaxed text-fg'
                : 'rounded-r-xl border-l-4 border-primary bg-surface-2 px-3.5 py-2.5 font-serif text-sm leading-relaxed text-fg'
            }
          >
            {c.quoteType === 'paraphrase' ? c.excerpt : `« ${c.excerpt} »`}
          </blockquote>
        </figure>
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
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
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
