import { ArrowUpRight, CircleAlert, ShieldCheck } from 'lucide-react'
import {
  COUNTRY_BY_CODE,
  DOMAIN_BY_ID,
  LANGUAGE_BY_CODE,
  regionLabel,
  TYPE_BY_ID,
} from '../../data/resourceTaxonomy.js'
import { formatCitationDate, safeExternalUrl } from '../../lib/citations.js'
import { useT } from '../../lib/i18n.js'
import CountryFlag from '../ui/CountryFlag.jsx'

const MAX_DOMAINS = 2

function StatusLine({ resource }) {
  const t = useT()
  if (resource.status === 'validated') {
    return (
      <p className="flex items-center gap-1.5 text-sm font-medium text-success">
        <ShieldCheck size={14} aria-hidden="true" /> {t('Contenu validé')}
        {resource.checkedAt && ` · ${formatCitationDate(resource.checkedAt)}`}
      </p>
    )
  }
  if (resource.status === 'link-checked') {
    return (
      <p className="text-sm text-fg-muted">
        <span className="font-medium text-fg">{t('Lien vérifié le {date}', { date: formatCitationDate(resource.checkedAt) })}</span>
        {' · '}{t('contenu non validé juridiquement')}
      </p>
    )
  }
  return (
    <p className="flex items-center gap-1.5 text-sm font-medium text-warning">
      <CircleAlert size={14} aria-hidden="true" /> {t('Lien non vérifié')}
    </p>
  )
}

/** One legal resource with its jurisdiction, classification and verification status. */
export default function ResourceCard({ resource }) {
  const t = useT()
  const country = COUNTRY_BY_CODE[resource.country]
  const domains = resource.domains.map((id) => DOMAIN_BY_ID[id]?.label).filter(Boolean)
  const languages = resource.languages.map((code) => t(LANGUAGE_BY_CODE[code]?.label ?? code)).join(', ')
  // Only http(s) links are rendered, exactly like citations: a bad entry in the
  // data file never becomes a javascript: or relative navigation.
  const url = safeExternalUrl(resource.url)
  const secondaryUrl = safeExternalUrl(resource.secondaryUrl)

  return (
    <article className="flex h-full flex-col rounded-xl border border-line bg-surface p-4 transition-colors hover:border-primary/40">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-muted">
        <span className="inline-flex items-center gap-1.5 font-medium text-fg">
          <CountryFlag code={resource.country} className="h-3" />
          {t(country?.label ?? resource.country)}
          {resource.region && ` · ${t(regionLabel(resource.country, resource.region))}`}
        </span>
        <span>{t(TYPE_BY_ID[resource.type]?.label ?? resource.type)}</span>
      </p>

      <h3 lang="fr" className="mt-2 font-semibold leading-snug text-fg">{resource.title}</h3>
      <p className="mt-0.5 text-sm text-fg-muted">{resource.organization}</p>
      <p lang="fr" className="mt-2 line-clamp-3 text-sm leading-6 text-fg-muted">{resource.description}</p>

      <p className="mt-2 flex-1 text-sm leading-5 text-fg-muted">
        {[...domains.slice(0, MAX_DOMAINS).map((label) => t(label)), languages].join(' · ')}
        {resource.publishedAt && <> · {t('Publié le {date}', { date: formatCitationDate(resource.publishedAt) })}</>}
      </p>

      {resource.note && (
        <p className="mt-3 rounded-lg bg-warning-soft px-3 py-2 text-sm leading-5 text-fg">{t(resource.note)}</p>
      )}

      <div className="mt-3 border-t border-line pt-3">
        <StatusLine resource={resource} />
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
          {url ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="tap gap-1.5 rounded text-sm font-semibold text-link hover:text-link hover:underline"
            >
              {t('Consulter la ressource')}
              <ArrowUpRight size={16} aria-hidden="true" />
              <span className="sr-only">: {resource.title} ({t('nouvel onglet')})</span>
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-fg-muted">
              {t('Consulter la ressource')}
            </span>
          )}
          {secondaryUrl && (
            <a
              href={secondaryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tap gap-1.5 rounded text-sm font-medium text-fg-muted hover:text-link hover:underline"
            >
              {resource.secondaryLabel}
              <ArrowUpRight size={15} aria-hidden="true" />
              <span className="sr-only">({t('nouvel onglet')})</span>
            </a>
          )}
        </div>
      </div>
    </article>
  )
}
