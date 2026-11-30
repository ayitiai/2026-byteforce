import { X } from 'lucide-react'
import {
  AUDIENCE_BY_ID,
  AUDIENCES,
  COUNTRIES,
  COUNTRY_BY_CODE,
  DOMAIN_BY_ID,
  DOMAIN_GROUPS,
  LANGUAGE_BY_CODE,
  LANGUAGES,
  regionLabel,
  RESOURCE_TYPES,
  TYPE_BY_ID,
} from '../../data/resourceTaxonomy.js'
import CountryFlag from '../ui/CountryFlag.jsx'
import { useT } from '../../lib/i18n.js'

const selectClass =
  'mt-1.5 block h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20'

function Field({ id, label, children }) {
  const t = useT()
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-navy">{t(label)}</label>
      {children}
    </div>
  )
}

/** Country chips: the first step of the "where do you live?" journey. */
export function CountrySelector({ value, counts, onChange }) {
  const t = useT()
  return (
    <div role="radiogroup" aria-label={t('Pays ou juridiction')} className="flex flex-wrap gap-2">
      {[{ code: '', label: 'Tous les pays' }, ...COUNTRIES].map(({ code, label }) => {
        const selected = value === code
        const count = code ? counts[code] ?? 0 : Object.values(counts).reduce((sum, n) => sum + n, 0)
        return (
          <button
            key={code || 'all'}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(code)}
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition ${
              selected
                ? 'border-navy bg-navy text-white shadow-sm'
                : 'border-slate-200 bg-white text-slate-700 hover:border-brand/40 hover:text-brand'
            }`}
          >
            {code && <CountryFlag code={code} />}
            {t(label)}
            <span className={`rounded-full px-1.5 text-xs ${selected ? 'bg-white/15' : 'bg-slate-100 text-slate-500'}`}>
              {count}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** Domain, type, language and audience filters (native selects for accessibility). */
export function FilterFields({ filters, onChange }) {
  const t = useT()
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
      <Field id="filter-domain" label="Domaine juridique">
        <select id="filter-domain" className={selectClass} value={filters.domain} onChange={(event) => onChange({ domain: event.target.value })}>
          <option value="">{t('Tous les domaines')}</option>
          {DOMAIN_GROUPS.map((group) => (
            <optgroup key={group.id} label={t(group.label)}>
              {group.domains.map(({ id, label }) => (
                <option key={id} value={id}>{t(label)}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </Field>
      <Field id="filter-type" label="Type de ressource">
        <select id="filter-type" className={selectClass} value={filters.type} onChange={(event) => onChange({ type: event.target.value })}>
          <option value="">{t('Tous les types')}</option>
          {RESOURCE_TYPES.map(({ id, label }) => <option key={id} value={id}>{t(label)}</option>)}
        </select>
      </Field>
      <Field id="filter-language" label="Langue">
        <select id="filter-language" className={selectClass} value={filters.language} onChange={(event) => onChange({ language: event.target.value })}>
          <option value="">{t('Toutes les langues')}</option>
          {LANGUAGES.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
        </select>
      </Field>
      <Field id="filter-audience" label="Public concerné">
        <select id="filter-audience" className={selectClass} value={filters.audience} onChange={(event) => onChange({ audience: event.target.value })}>
          <option value="">{t('Tous les publics')}</option>
          {AUDIENCES.map(({ id, label }) => <option key={id} value={id}>{t(label)}</option>)}
        </select>
      </Field>
    </div>
  )
}

function chipLabel(key, filters) {
  const value = filters[key]
  switch (key) {
    case 'q': return `« ${value} »`
    case 'country': return COUNTRY_BY_CODE[value]?.label
    case 'region': return regionLabel(filters.country, value)
    case 'group': return DOMAIN_GROUPS.find(({ id }) => id === value)?.label
    case 'domain': return DOMAIN_BY_ID[value]?.label
    case 'type': return TYPE_BY_ID[value]?.label
    case 'language': return LANGUAGE_BY_CODE[value]?.label
    case 'audience': return AUDIENCE_BY_ID[value]?.label
    default: return value
  }
}

/** Removable chips for every active filter. */
export function ActiveFilters({ filters, onRemove, onReset }) {
  const t = useT()
  const keys = Object.keys(filters).filter((key) => filters[key])
  if (!keys.length) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      {keys.map((key) => {
        const label = chipLabel(key, filters)
        return (
          <button
            key={key}
            type="button"
            onClick={() => onRemove(key)}
            aria-label={t('Retirer le filtre {label}', { label: t(label) })}
            className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-brand/10 py-1 pl-3 pr-2 text-sm font-medium text-brand transition hover:bg-brand/15"
          >
            <span className="truncate">{t(label)}</span>
            <X size={14} aria-hidden="true" className="shrink-0" />
          </button>
        )
      })}
      <button type="button" onClick={onReset} className="rounded-full px-2 py-1 text-sm font-medium text-slate-500 underline-offset-2 hover:text-navy hover:underline">
        {t('Tout effacer')}
      </button>
    </div>
  )
}
