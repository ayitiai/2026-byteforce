import { ArrowRight, Info, SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'
import { legalResources } from '../../data/legalResources.js'
import { COUNTRY_BY_CODE, DOMAIN_GROUPS, RESOURCE_TYPES } from '../../data/resourceTaxonomy.js'
import { useT } from '../../lib/i18n.js'
import { EMPTY_FILTERS } from '../../lib/resourceFilters.js'

// Sections of the /ressources page, kept out of the page component so it only
// handles filters, URL state and layout.

export function CountryContext({ filters, onChange }) {
  const t = useT()
  const country = COUNTRY_BY_CODE[filters.country]
  if (!country) return null
  const diaspora = country.code !== 'HT' && country.code !== 'INT'

  return (
    <div className="rounded-2xl border border-brand/20 bg-brand/5 p-4 sm:p-5">
      <div className="flex gap-3">
        <Info size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-brand" />
        <div className="min-w-0 space-y-3 text-sm leading-6 text-slate-300">
          {country.code === 'HT' && (
            <p>{t('Ressources sur le droit haïtien : textes officiels, institutions et outils de recherche.')}</p>
          )}
          {country.code === 'INT' && (
            <p>{t("Conventions et organismes internationaux. Vérifiez toujours qu'Haïti et votre pays de résidence sont parties au texte concerné.")}</p>
          )}
          {diaspora && (
            <p>
              {t('Ces ressources concernent le droit applicable en')}{' '}
              <strong>{t(country.label)}</strong>.{' '}
              {t("Le droit haïtien ne régit pas votre situation sur place, mais il peut rester utile pour des questions liées à Haïti (nationalité, état civil, biens en Haïti).")}{' '}
              <button
                type="button"
                onClick={() => onChange({ country: 'HT', region: '' })}
                className="font-semibold text-brand hover:underline"
              >
                {t('Voir les ressources sur Haïti')}
              </button>
            </p>
          )}
          {country.note && <p>{t(country.note)}</p>}
          {country.regions && (
            <div
              role="radiogroup"
              aria-label={t('Juridiction en {country}', { country: t(country.label) })}
              className="flex flex-wrap gap-2"
            >
              {[{ code: '', label: 'Toutes les juridictions' }, ...country.regions].map(({ code, label }) => (
                <button
                  key={code || 'all'}
                  type="button"
                  role="radio"
                  aria-checked={filters.region === code}
                  onClick={() => onChange({ region: code })}
                  className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                    filters.region === code
                      ? 'border-brand bg-brand text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:border-brand hover:text-brand'
                  }`}
                >
                  {t(label)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function ThemeDirectory({ onChange }) {
  const t = useT()
  const columns = [
    ...DOMAIN_GROUPS.map((group) => ({
      id: group.id,
      title: group.label,
      items: group.domains.map(({ id, label }) => ({
        id,
        label,
        count: legalResources.filter(
          (resource) =>
            resource.domains.includes(id) && (group.id !== 'haiti' || resource.country === 'HT'),
        ).length,
        apply: () => onChange({ domain: id, ...(group.id === 'haiti' ? { country: 'HT' } : {}) }),
      })),
    })),
    {
      id: 'practical',
      title: t('Ressources pratiques'),
      items: RESOURCE_TYPES.map(({ id, label }) => ({
        id,
        label,
        count: legalResources.filter((resource) => resource.type === id).length,
        apply: () => onChange({ type: id }),
      })),
    },
  ]

  return (
    <section aria-labelledby="themes-heading">
      <h2 id="themes-heading" className="text-xl font-bold tracking-tight text-white sm:text-2xl">
        {t('Explorer par thème')}
      </h2>
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {columns.map(({ id, title, items }) => (
          <div
            key={id}
            className="rounded-2xl border border-white/10 bg-navy-2 p-5 shadow-sm transition hover:shadow-md hover:shadow-black/20"
          >
            <h3 className="text-sm font-semibold uppercase tracking-wide text-info">{t(title)}</h3>
            <ul className="mt-3 space-y-0.5">
              {items.map((item) => (
                <li key={item.id}>
                  {item.count ? (
                    <button
                      type="button"
                      onClick={item.apply}
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-sm text-slate-300 transition hover:bg-white/5 hover:text-brand"
                    >
                      <span>{t(item.label)}</span>
                      <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-xs font-medium text-slate-400">
                        {item.count}
                      </span>
                    </button>
                  ) : (
                    <span className="flex items-center justify-between gap-3 px-2 py-1.5 text-sm text-slate-500">
                      <span>{t(item.label)}</span>
                      <span className="shrink-0 text-xs">{t('bientôt')}</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

export function EmptyResults({ filters, onChange, onReset }) {
  const t = useT()
  const country = COUNTRY_BY_CODE[filters.country]
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/15 bg-navy-2 px-6 py-12 text-center">
      <SearchX size={28} aria-hidden="true" className="text-slate-500" />
      <h3 className="mt-4 text-lg font-semibold text-white">{t('Aucune ressource ne correspond')}</h3>
      <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">
        {t("Le catalogue est en cours d'enrichissement et ne couvre pas encore tous les domaines")}
        {country ? ` ${t('pour')} ${t(country.label)}` : ''}.{' '}
        {t("Élargissez votre recherche ou interrogez l'assistant.")}
      </p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        {country && (
          <button
            type="button"
            onClick={() => onChange({ ...EMPTY_FILTERS, country: filters.country }, true)}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-brand hover:text-brand"
          >
            {t('Toutes les ressources : {country}', { country: t(country.label) })}
          </button>
        )}
        <button
          type="button"
          onClick={onReset}
          className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-brand hover:text-brand"
        >
          {t('Réinitialiser les filtres')}
        </button>
        <Link
          to="/assistant"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          {t("Demander à l'assistant")} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
