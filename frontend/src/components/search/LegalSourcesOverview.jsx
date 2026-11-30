import { ExternalLink, FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LEGAL_STATUS_LABELS, legalDocuments } from '../../data/legalDocuments.js'

const FEATURED_IDS = [
  'haiti-constitution-1987-amended-copy',
  'haiti-fiscal-code-2026',
  'haiti-customs-code-2023',
  'haiti-civil-code-1864-archive',
]

export default function LegalSourcesOverview() {
  const documents = FEATURED_IDS.map((id) => legalDocuments.find((document) => document.id === id)).filter(Boolean)

  return (
    <section aria-labelledby="official-texts-heading" className="space-y-4">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-brand">Textes haïtiens de référence</p>
        <h2 id="official-texts-heading" className="mt-1 text-xl font-bold text-navy">Sources et état des textes</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Les liens renvoient aux publications ou notices des sources. L’API de recherche prend en charge les corpus Constitution et Code pénal. Les corpus Code civil, Code fiscal et Douanes ne sont pas indexés; ils restent consultables dans Ressources.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {documents.map((document) => (
          <article key={document.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-start gap-3">
              <FileText size={19} aria-hidden="true" className="mt-0.5 shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold leading-6 text-navy">{document.title}</h3>
                <p className="mt-1 text-xs font-medium text-slate-500">{LEGAL_STATUS_LABELS[document.legalStatus]}</p>
                <p className="mt-2 text-sm leading-5 text-slate-600">{document.note}</p>
                <a href={document.sourcePdfUrl ?? document.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
                  {document.sourceActionLabel ?? 'Consulter la source'} <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>
            </div>
          </article>
        ))}
      </div>
      <Link to="/ressources" className="inline-flex text-sm font-semibold text-brand hover:underline">Ouvrir la bibliothèque documentaire complète →</Link>
    </section>
  )
}
