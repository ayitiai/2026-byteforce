import { ExternalLink, FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useT } from '../../lib/i18n.js'
import { LEGAL_STATUS_LABELS, legalDocuments } from '../../data/legalDocuments.js'

const FEATURED_IDS = [
  'haiti-constitution-1987-amended-copy',
  'haiti-fiscal-code-2026',
  'haiti-customs-code-2023',
  'haiti-civil-code-1864-archive',
]

export default function LegalSourcesOverview() {
  const t = useT()
  const documents = FEATURED_IDS.map((id) => legalDocuments.find((document) => document.id === id)).filter(Boolean)

  return (
    <section aria-labelledby="official-texts-heading" className="space-y-4 border-t border-line pt-6">
      <div>
        <h2 id="official-texts-heading" className="text-xl font-bold text-fg">{t('Sources et état des textes')}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-fg-muted">
          {t('Chaque texte renvoie à sa publication d’origine, avec ce que l’on sait de son statut.')}
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {documents.map((document) => (
          <article key={document.id} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <FileText size={19} aria-hidden="true" className="mt-0.5 shrink-0 text-link" />
              <div className="min-w-0 flex-1">
                <h3 lang="fr" className="font-semibold leading-6 text-fg">{document.title}</h3>
                <p className="mt-1 text-sm font-medium text-fg-muted">{t(LEGAL_STATUS_LABELS[document.legalStatus])}</p>
                <p lang="fr" className="mt-2 text-sm leading-6 text-fg-muted">{document.note}</p>
                <a href={document.sourcePdfUrl ?? document.sourceUrl} target="_blank" rel="noopener noreferrer" className="tap mt-2 gap-1 text-sm font-semibold text-link hover:underline">
                  {t(document.sourceActionLabel ?? 'Consulter la source')} <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>
            </div>
          </article>
        ))}
      </div>
      <Link to="/ressources" className="tap text-sm font-semibold text-link hover:underline">{t('Voir les textes haïtiens')}</Link>
    </section>
  )
}
