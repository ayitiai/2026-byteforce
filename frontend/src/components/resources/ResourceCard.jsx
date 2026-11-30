import {
  ArrowUpRight,
  BookOpen,
  Building2,
  CircleAlert,
  FileText,
  Gavel,
  HandHeart,
  Landmark,
  Languages,
  LibraryBig,
  ScrollText,
  ShieldCheck,
} from 'lucide-react'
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

const TYPE_ICONS = {
  guide: BookOpen,
  law: ScrollText,
  constitution: ScrollText,
  convention: FileText,
  agency: Building2,
  court: Gavel,
  'rights-org': ShieldCheck,
  'legal-aid': HandHeart,
  forms: FileText,
  database: LibraryBig,
}

const MAX_DOMAINS = 2

function StatusLine({ resource }) {
  const t = useT()
  if (resource.status === 'validated') {
    return (
      <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <ShieldCheck size={14} aria-hidden="true" /> {t('Contenu validé')}
        {resource.checkedAt && ` · ${formatCitationDate(resource.checkedAt)}`}
      </p>
    )
  }
  if (resource.status === 'link-checked') {
    return (
      <p className="text-xs text-slate-500">
        <span className="font-medium text-slate-700">{t('Lien vérifié le {date}', { date: formatCitationDate(resource.checkedAt) })}</span>
        {' · '}{t('contenu non validé juridiquement')}
      </p>
    )
  }
  return (
    <p className="flex items-center gap-1.5 text-xs font-medium text-amber-800">
      <CircleAlert size={14} aria-hidden="true" /> {t('Lien non vérifié')}
    </p>
  )
}

/** One legal resource with its jurisdiction, classification and verification status. */
export default function ResourceCard({ resource }) {
  const t = useT()
  const country = COUNTRY_BY_CODE[resource.country]
  const Icon = TYPE_ICONS[resource.type] ?? Landmark
  const domains = resource.domains.map((id) => DOMAIN_BY_ID[id]?.label).filter(Boolean)
  const languages = resource.languages.map((code) => t(LANGUAGE_BY_CODE[code]?.label ?? code)).join(', ')
  // Only http(s) links are rendered, exactly like citations: a bad entry in the
  // data file never becomes a javascript: or relative navigation.
  const url = safeExternalUrl(resource.url)
  const secondaryUrl = safeExternalUrl(resource.secondaryUrl)

  return (
    <article className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:border-brand/30 hover:shadow-md hover:shadow-navy/5 motion-safe:hover:-translate-y-0.5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
          <Icon size={20} aria-hidden="true" />
        </span>
        <p className="flex min-w-0 flex-wrap justify-end gap-1.5 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-navy/5 px-2.5 py-1 text-navy">
            <CountryFlag code={resource.country} className="h-3" />
            {t(country?.label ?? resource.country)}
            {resource.region && ` · ${t(regionLabel(resource.country, resource.region))}`}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
            {t(TYPE_BY_ID[resource.type]?.label ?? resource.type)}
          </span>
        </p>
      </div>

      <h3 className="mt-4 text-base font-semibold leading-snug text-navy sm:text-lg">{resource.title}</h3>
      <p className="mt-1 text-xs text-slate-500">{resource.organization}</p>
      <p className="mt-3 flex-1 text-sm leading-6 text-slate-600">{resource.description}</p>

      {domains.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={t('Domaines juridiques')}>
          {domains.slice(0, MAX_DOMAINS).map((label) => (
            <li key={label} className="rounded-md border border-slate-200 px-2 py-0.5 text-xs text-slate-600">
              {t(label)}
            </li>
          ))}
          {domains.length > MAX_DOMAINS && (
            <li className="rounded-md px-1 py-0.5 text-xs text-slate-500" title={domains.slice(MAX_DOMAINS).join(', ')}>
              +{domains.length - MAX_DOMAINS}
            </li>
          )}
        </ul>
      )}

      <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
        <Languages size={13} aria-hidden="true" /> {languages}
        {resource.publishedAt && <> · {t('Publié le {date}', { date: formatCitationDate(resource.publishedAt) })}</>}
      </p>

      {resource.note && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">{t(resource.note)}</p>
      )}

      <div className="mt-4 border-t border-slate-100 pt-4">
        <StatusLine resource={resource} />
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          {url ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-brand hover:text-blue-700 hover:underline"
            >
              {t('Consulter la ressource')}
              <ArrowUpRight size={16} aria-hidden="true" />
              <span className="sr-only">: {resource.title} ({t('nouvel onglet')})</span>
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500">
              {t('Consulter la ressource')}
            </span>
          )}
          {secondaryUrl && (
            <a
              href={secondaryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded text-sm font-medium text-slate-600 hover:text-brand hover:underline"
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
