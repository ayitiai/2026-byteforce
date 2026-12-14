import { useMemo, useState } from 'react'
import { AlertTriangle, BookOpen, Download, ExternalLink, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useT } from '../../lib/i18n.js'
import { DOCUMENT_TYPES, DOCUMENT_VERIFICATION_FILTERS, filterLegalDocuments, LEGAL_STATUS_LABELS, legalDocuments, VERIFICATION_STATUS_LABELS } from '../../data/legalDocuments.js'

const TYPE_LABELS = { constitution: 'Constitution', code: 'Code', law: 'Loi', decree: 'Décret' }
const fileSize = (bytes) => bytes == null ? 'Hébergé par la source' : bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} Mo` : `${Math.ceil(bytes / 1_000)} Ko`

const LEGAL_STATUS_TONES = { in_force: 'bg-surface-2 text-fg' }

/** One text: what it is and how far it can be trusted; the rest on demand. */
function DocumentCard({ document }) {
  const t = useT()
  return (
    <article className="py-7">
      <p className="flex flex-wrap gap-2 text-sm">
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-fg">{t(TYPE_LABELS[document.documentType])}</span>
        <span className={`rounded-full px-2.5 py-1 ${LEGAL_STATUS_TONES[document.legalStatus] ?? 'bg-warning-soft text-warning'}`}>
          <span className="sr-only">{t('Statut juridique')} : </span>
          <span>{t(LEGAL_STATUS_LABELS[document.legalStatus] ?? 'Non établi')}</span>
        </span>
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium ${document.verificationStatus === 'verified' ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'}`}>
          {document.verificationStatus !== 'verified' && <AlertTriangle size={13} aria-hidden="true" />}
          {t(VERIFICATION_STATUS_LABELS[document.verificationStatus])}
        </span>
      </p>
      <h3 lang="fr" className="mt-3 font-heading text-lg font-semibold leading-snug text-fg sm:text-xl">{document.title}</h3>
      <p lang="fr" className="mt-1.5 max-w-3xl text-sm leading-6 text-fg-muted">{document.version}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {document.fileUrl ? <>
          <Link to={`/ressources/document/${document.slug}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary-soft px-4 py-2 text-sm font-semibold text-link hover:bg-hover"><BookOpen size={16} aria-hidden="true" /> {t('Consulter le PDF')}</Link>
          <a href={document.fileUrl} download={document.fileName} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-4 py-2 text-sm font-semibold text-fg hover:border-primary hover:text-fg"><Download size={16} aria-hidden="true" /> {t('Télécharger')}</a>
        </> : <a href={document.sourcePdfUrl ?? document.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary-soft px-4 py-2 text-sm font-semibold text-link hover:bg-hover"><ExternalLink size={16} aria-hidden="true" /> {t(document.sourceActionLabel ?? 'Consulter à la source')}</a>}
      </div>
      <details className="mt-3 max-w-3xl text-sm">
        <summary className="cursor-pointer rounded py-2 font-medium text-fg hover:text-fg">
          {t('Provenance et limites')}<span className="sr-only"> : {document.title}</span>
        </summary>
        <p lang="fr" className="mt-2 leading-6 text-fg-muted">{document.description}</p>
        <p lang="fr" className="mt-3 rounded-lg border border-warning/30 bg-warning-soft p-3 leading-6 text-fg">{document.note}</p>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <div><dt className="text-fg-muted">{t('Publication juridique')}</dt><dd className="mt-1 text-fg-muted">{document.publicationDate ?? t('Non établie')}</dd></div>
          <div><dt className="text-fg-muted">{t('Pages')}</dt><dd className="mt-1 text-fg-muted">{document.pageCount ?? t('Non indiqué')}</dd></div>
          <div><dt className="text-fg-muted">{t('Fichier PDF')}</dt><dd className="mt-1 text-fg-muted">{t(fileSize(document.fileSize))}</dd></div>
          <div className="col-span-2"><dt className="text-fg-muted">{t('Provenance du fichier')}</dt><dd className="mt-1 leading-5 text-fg-muted">{document.sourceName}</dd></div>
        </dl>
        <p className="mt-3 text-sm leading-5 text-fg-muted">{t('À lire ici seulement : l’assistant ne répond pas à partir de ce document.')}</p>
        {(document.sourceUrl || document.statusReferenceUrl) && <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {document.sourceUrl && <a className="tap gap-1 text-link hover:underline" href={document.sourceUrl} target="_blank" rel="noopener noreferrer">{document.sourceLabel}<ExternalLink className="shrink-0" size={13} aria-hidden="true" /></a>}
          {document.statusReferenceUrl && <a className="tap gap-1 text-link hover:underline" href={document.statusReferenceUrl} target="_blank" rel="noopener noreferrer">{document.statusReferenceLabel}<ExternalLink className="shrink-0" size={13} aria-hidden="true" /></a>}
        </div>}
      </details>
    </article>
  )
}

export default function LegalDocumentLibrary() {
  const t = useT()
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const [verification, setVerification] = useState('all')
  const results = useMemo(() => filterLegalDocuments(legalDocuments, { query, type, verification }), [query, type, verification])
  return (
    <section aria-labelledby="legal-pdf-heading" aria-label={t('Bibliothèque de documents juridiques')} className="space-y-5">
      <div>
        <h2 id="legal-pdf-heading" className="ed-heading text-fg">{t('Textes juridiques haïtiens')}</h2>
        <p className="mt-3 max-w-3xl leading-7 text-fg-muted">{t('Textes officiels consultables à la source et copies fournies, avec leur statut juridique et leur provenance. Les fichiers marqués comme archive ou copie non authentifiée ne sont pas présentés comme du droit en vigueur.')}</p>
      </div>
      <div className="grid gap-3 lg:grid-cols-[minmax(12rem,1fr)_14rem_16rem]">
        <label className="relative block"><span className="sr-only">{t('Rechercher dans la bibliothèque documentaire')}</span><Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" size={17} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Titre, mot-clé, version ou source')} className="field w-full pl-10!" /></label>
        <label className="sr-only" htmlFor="legal-document-type">{t('Type de document')}</label><select id="legal-document-type" value={type} onChange={(event) => setType(event.target.value)} className="field">{DOCUMENT_TYPES.map((item) => <option key={item.id} value={item.id}>{t(item.label)}</option>)}</select>
        <label className="sr-only" htmlFor="legal-document-verification">{t('Statut de vérification')}</label><select id="legal-document-verification" value={verification} onChange={(event) => setVerification(event.target.value)} className="field">{DOCUMENT_VERIFICATION_FILTERS.map((item) => <option key={item.id} value={item.id}>{t(item.label)}</option>)}</select>
      </div>
      <p aria-live="polite" className="text-sm text-fg-muted">{results.length} {t(results.length === 1 ? 'document' : 'documents')}</p>
      {results.length ? <ul className="divide-y divide-line border-y border-line">{results.map((document) => <li key={document.id} className="min-w-0"><DocumentCard document={document} /></li>)}</ul> : <div className="rounded-2xl border border-dashed border-line px-5 py-10 text-center"><p className="font-semibold text-fg">{t('Aucun document correspondant')}</p><p className="mt-2 text-sm text-fg-muted">{t('Modifiez la recherche ou les filtres.')}</p><button type="button" onClick={() => { setQuery(''); setType('all'); setVerification('all') }} className="mt-4 min-h-11 rounded-xl border border-line-strong bg-surface px-4 text-sm font-semibold text-fg hover:bg-hover">{t('Réinitialiser les filtres')}</button></div>}
    </section>
  )
}
