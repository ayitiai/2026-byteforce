import { useMemo, useState } from 'react'
import { AlertTriangle, BookOpen, Download, ExternalLink, FileText, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DOCUMENT_TYPES, DOCUMENT_VERIFICATION_FILTERS, filterLegalDocuments, LEGAL_STATUS_LABELS, legalDocuments, VERIFICATION_STATUS_LABELS } from '../../data/legalDocuments.js'

const TYPE_LABELS = { constitution: 'Constitution', code: 'Code', law: 'Loi', decree: 'Décret' }
const fileSize = (bytes) => bytes == null ? 'Hébergé par la source' : bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} Mo` : `${Math.ceil(bytes / 1_000)} Ko`

function DocumentCard({ document }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-white/10 bg-[#122541] p-5 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#12C7B0]/10 text-[#12C7B0]"><FileText size={22} aria-hidden="true" /></span>
        <div className="flex flex-wrap justify-end gap-2 text-xs">
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-slate-200">Haïti · {TYPE_LABELS[document.documentType]}</span>
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium ${document.verificationStatus === 'verified' ? 'bg-emerald-400/10 text-emerald-200' : 'bg-amber-400/10 text-amber-200'}`}>
            {document.verificationStatus !== 'verified' && <AlertTriangle size={13} aria-hidden="true" />}
            {VERIFICATION_STATUS_LABELS[document.verificationStatus]}
          </span>
        </div>
      </div>
      <h3 className="mt-4 text-lg font-semibold leading-snug text-white">{document.title}</h3>
      <p className="mt-2 flex-1 text-sm leading-6 text-slate-300">{document.description}</p>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/10 pt-4 text-xs">
        <div><dt className="text-slate-500">Version</dt><dd className="mt-1 leading-5 text-slate-300">{document.version}</dd></div>
        <div><dt className="text-slate-500">Statut juridique</dt><dd className="mt-1 text-slate-300">{LEGAL_STATUS_LABELS[document.legalStatus] ?? 'Non établi'}</dd></div>
        <div><dt className="text-slate-500">Publication juridique</dt><dd className="mt-1 text-slate-300">{document.publicationDate ?? 'Non établie'}</dd></div>
        <div><dt className="text-slate-500">Pages</dt><dd className="mt-1 text-slate-300">{document.pageCount ?? 'Non indiqué'}</dd></div>
        <div><dt className="text-slate-500">Fichier PDF</dt><dd className="mt-1 text-slate-300">{fileSize(document.fileSize)}</dd></div>
        <div className="col-span-2"><dt className="text-slate-500">Provenance du fichier</dt><dd className="mt-1 leading-5 text-slate-300">{document.sourceName}</dd></div>
      </dl>
      <p className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-xs leading-5 text-amber-100">{document.note}</p>
      <p className="mt-3 text-xs text-slate-400">Consultation manuelle uniquement. Ce document n’est pas ajouté au corpus de recherche de l’assistant IA.</p>
      <div className="mt-5 flex flex-wrap gap-3 border-t border-white/10 pt-4">
        {document.fileUrl ? <>
          <Link to={`/ressources/document/${document.id}`} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#12C7B0] px-4 py-2 text-sm font-semibold text-[#0B1930] hover:bg-[#22d7c2]"><BookOpen size={16} aria-hidden="true" /> Consulter le PDF</Link>
          <a href={document.fileUrl} download={document.fileName} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-[#12C7B0] hover:text-white"><Download size={16} aria-hidden="true" /> Télécharger</a>
        </> : <a href={document.sourcePdfUrl ?? document.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#12C7B0] px-4 py-2 text-sm font-semibold text-[#0B1930] hover:bg-[#22d7c2]"><ExternalLink size={16} aria-hidden="true" /> {document.sourceActionLabel ?? 'Consulter à la source'}</a>}
      </div>
      {(document.sourceUrl || document.statusReferenceUrl) && <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs">
        {document.sourceUrl && <a className="text-[#12C7B0] hover:underline" href={document.sourceUrl} target="_blank" rel="noopener noreferrer">{document.sourceLabel}<ExternalLink className="ml-1 inline" size={12} aria-hidden="true" /></a>}
        {document.statusReferenceUrl && <a className="text-[#12C7B0] hover:underline" href={document.statusReferenceUrl} target="_blank" rel="noopener noreferrer">{document.statusReferenceLabel}<ExternalLink className="ml-1 inline" size={12} aria-hidden="true" /></a>}
      </div>}
    </article>
  )
}

export default function LegalDocumentLibrary() {
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const [verification, setVerification] = useState('all')
  const results = useMemo(() => filterLegalDocuments(legalDocuments, { query, type, verification }), [query, type, verification])
  return (
    <section aria-labelledby="legal-pdf-heading" aria-label="Bibliothèque de documents juridiques" className="space-y-5 rounded-3xl border border-white/10 bg-[#0e203a] p-4 sm:p-6 lg:p-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#12C7B0]">Documents PDF</p>
        <h2 id="legal-pdf-heading" className="mt-2 text-2xl font-bold tracking-tight text-white">Textes juridiques haïtiens</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">Textes officiels consultables à la source et copies fournies, avec leur statut juridique et leur provenance. Les fichiers marqués comme archive ou copie non authentifiée ne sont pas présentés comme du droit en vigueur.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-[minmax(12rem,1fr)_14rem_16rem]">
        <label className="relative block"><span className="sr-only">Rechercher dans la bibliothèque documentaire</span><Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={17} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Titre, mot-clé, version ou source" className="h-11 w-full rounded-xl border border-white/15 bg-white pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#12C7B0]" /></label>
        <label className="sr-only" htmlFor="legal-document-type">Type de document</label><select id="legal-document-type" value={type} onChange={(event) => setType(event.target.value)} className="h-11 rounded-xl border border-white/15 bg-[#122541] px-3 text-sm text-white">{DOCUMENT_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
        <label className="sr-only" htmlFor="legal-document-verification">Statut de vérification</label><select id="legal-document-verification" value={verification} onChange={(event) => setVerification(event.target.value)} className="h-11 rounded-xl border border-white/15 bg-[#122541] px-3 text-sm text-white">{DOCUMENT_VERIFICATION_FILTERS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
      </div>
      <p aria-live="polite" className="text-sm text-slate-400">{results.length} {results.length === 1 ? 'document' : 'documents'}</p>
      {results.length ? <ul className="grid gap-4 xl:grid-cols-2">{results.map((document) => <li key={document.id} className="min-w-0"><DocumentCard document={document} /></li>)}</ul> : <div className="rounded-2xl border border-dashed border-white/20 px-5 py-10 text-center"><p className="font-semibold text-white">Aucun document correspondant</p><p className="mt-2 text-sm text-slate-400">Modifiez la recherche ou les filtres.</p></div>}
    </section>
  )
}
