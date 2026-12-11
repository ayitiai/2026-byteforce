import { ChevronDown, Search, SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { useT } from '../lib/i18n.js'
import LegalDisclaimer from '../components/layout/LegalDisclaimer.jsx'
import ResourceCard from '../components/resources/ResourceCard.jsx'
import LegalDocumentLibrary from '../components/resources/LegalDocumentLibrary.jsx'
import { ActiveFilters, CountrySelector, FilterFields } from '../components/resources/ResourceFilters.jsx'
import { CountryContext, EmptyResults, ThemeDirectory } from '../components/resources/ResourceSections.jsx'
import { legalResources } from '../data/legalResources.js'
import { COUNTRY_BY_CODE } from '../data/resourceTaxonomy.js'
import {
  activeFilterCount,
  countByCountry,
  EMPTY_FILTERS,
  filterResources,
  parseFilters,
  toSearchParams,
} from '../lib/resourceFilters.js'
import { DESKTOP_QUERY, useMediaQuery } from '../hooks/useMediaQuery.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

const PAGE_SIZE = 10
const COUNTS = countByCountry(legalResources)

/** Directory without any filter; any filter in the URL also opens the directory. */
const DIRECTORY_URL = '/ressources?vue=annuaire'

const HELP = [
  {
    question: 'La bonne juridiction',
    answer:
      "Les règles changent d'un pays à l'autre, et parfois d'un État ou d'une province à l'autre. Partez toujours de votre lieu de résidence.",
  },
  {
    question: 'Vérifiez les sources',
    answer:
      "Contrôlez la date et la version des textes sur le site officiel. Un texte ancien n'est pas forcément toujours en vigueur.",
  },
  {
    question: 'Protégez vos données',
    answer:
      "Ne partagez ni noms, ni numéros de dossier, ni adresses dans vos recherches ou vos questions à l'assistant.",
  },
  {
    question: 'JuriPredict remplace-t-il un avocat ?',
    answer:
      "Non. JuriPredict est un outil d'information et d'aide à la recherche. Ses réponses peuvent être incomplètes ou erronées et ne constituent pas un avis juridique professionnel.",
  },
  {
    question: "Le droit haïtien s'applique-t-il si je vis à l'étranger ?",
    answer:
      "En règle générale, votre situation sur place (travail, logement, séjour, famille) relève du droit du pays où vous vivez. Le droit haïtien peut rester utile pour certaines questions liées à Haïti, comme la nationalité haïtienne, les actes d'état civil ou des biens situés en Haïti. En cas de doute, consultez un service d'assistance juridique local.",
  },
  {
    question: 'Que signifie « lien vérifié » ?',
    answer:
      "Que l'adresse officielle répondait à la date indiquée. Cela ne garantit ni l'exactitude ni l'actualité du contenu : vérifiez toujours la version et la date des textes sur le site de l'organisme.",
  },
]

function ViewLink({ to, current, title, text }) {
  const t = useT()
  return (
    <Link
      to={to}
      aria-current={current ? 'page' : undefined}
      className={`flex-1 rounded-xl border px-4 py-3 transition ${
        current ? 'border-primary bg-primary-soft text-fg' : 'border-line bg-surface text-fg hover:border-line-strong'
      }`}
    >
      <span className="block font-semibold">{t(title)}</span>
      <span className="mt-0.5 hidden text-sm text-fg-muted sm:block">{t(text)}</span>
    </Link>
  )
}

/** Official bodies, guides and laws by country of residence. */
function Directory({ filters, setSearchParams }) {
  const t = useT()
  const results = useMemo(() => filterResources(legalResources, filters), [filters])
  // Phones: fewer cards at first, so the end of the page stays within reach.
  const pageSize = useMediaQuery(DESKTOP_QUERY) ? PAGE_SIZE : PAGE_SIZE / 2
  const [visible, setVisible] = useState(pageSize)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filterCount = activeFilterCount(filters)
  const hasCriteria = filterCount > 0 || Boolean(filters.q)

  // replace: typing in the search box should not create one history entry per key.
  function update(partial, replaceAll = false, replace = false) {
    const next = replaceAll ? { ...EMPTY_FILTERS, ...partial } : { ...filters, ...partial }
    if ('country' in partial && partial.country !== filters.country && !('region' in partial))
      next.region = ''
    const params = toSearchParams(next)
    // Clearing the last filter must not switch to the other view.
    if (!params.size) params.set('vue', 'annuaire')
    setSearchParams(params, { replace, preventScrollReset: true })
    setVisible(pageSize)
  }

  const reset = () => update(EMPTY_FILTERS, true)

  return (
    <div className="space-y-8">
      <section id="pays" aria-labelledby="country-heading" className="scroll-mt-24 space-y-4">
        <div>
          <h2 id="country-heading" className="text-xl font-bold tracking-tight text-fg sm:text-2xl">
            {t('Où vivez-vous ?')}
          </h2>
          <p className="mt-1 text-sm text-fg-muted">
            {t('Choisissez votre pays de résidence pour voir les ressources de votre juridiction.')}
          </p>
        </div>
        <CountrySelector value={filters.country} counts={COUNTS} onChange={(country) => update({ country })} />
        <CountryContext filters={filters} onChange={update} />
        <form role="search" className="relative max-w-2xl" onSubmit={(event) => event.preventDefault()}>
          <label htmlFor="resource-search" className="sr-only">{t('Rechercher dans l’annuaire')}</label>
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" />
          <input
            id="resource-search"
            type="search"
            value={filters.q}
            onChange={(event) => update({ q: event.target.value }, false, true)}
            placeholder={t('Rechercher un organisme, une loi, un guide…')}
            className="field w-full pl-11!"
          />
        </form>
        {!hasCriteria && <ThemeDirectory onChange={update} />}
      </section>

      <section aria-labelledby="results-heading" className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
        <aside aria-label={t('Filtres')} className="lg:sticky lg:top-24 lg:self-start">
          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            aria-controls="resource-filters"
            className="flex w-full items-center justify-between rounded-xl border border-line bg-surface px-4 py-3 text-sm font-semibold text-fg lg:hidden"
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal size={16} aria-hidden="true" /> {t('Filtres')}
            </span>
            {filterCount > 0 && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-on-primary">{filterCount}</span>
            )}
          </button>
          <div
            id="resource-filters"
            className={`${filtersOpen ? 'mt-3 block' : 'hidden'} rounded-2xl border border-line bg-surface p-4 lg:mt-0 lg:block lg:border-0 lg:bg-transparent lg:p-0`}
          >
            <FilterFields filters={filters} onChange={update} />
          </div>
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="flex flex-col gap-2">
            <h2 id="results-heading" className="text-xl font-bold tracking-tight text-fg sm:text-2xl">
              {t(hasCriteria ? 'Résultats' : 'Toutes les ressources')}
            </h2>
            <p aria-live="polite" className="text-sm text-fg-muted">
              {results.length} {t(results.length === 1 ? 'ressource' : 'ressources')}
              {filters.country && ` · ${t(COUNTRY_BY_CODE[filters.country].label)}`}
            </p>
            <ActiveFilters
              filters={filters}
              onRemove={(key) => update({ [key]: '', ...(key === 'country' ? { region: '' } : {}) })}
              onReset={reset}
            />
          </div>

          {results.length ? (
            <>
              <ul className="grid gap-3 sm:grid-cols-2">
                {results.slice(0, visible).map((resource) => (
                  <li key={resource.id} className="min-w-0">
                    <ResourceCard resource={resource} />
                  </li>
                ))}
              </ul>
              {results.length > visible && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setVisible((count) => count + PAGE_SIZE)}
                    className="rounded-xl border border-line bg-surface-2 px-5 py-2.5 text-sm font-semibold text-fg transition hover:border-line-strong hover:text-fg"
                  >
                    {t('Afficher plus ({count} restantes)', { count: results.length - visible })}
                  </button>
                </div>
              )}
            </>
          ) : (
            <EmptyResults filters={filters} onChange={update} onReset={reset} />
          )}
        </div>
      </section>
    </div>
  )
}

/**
 * Two views of one page, so that each search has a single scope: the Haitian
 * texts (default) and the directory of official resources by country.
 */
export default function RessourcesPage() {
  const t = useT()
  useDocumentTitle(t('Textes et ressources'))
  const { hash } = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => parseFilters(searchParams), [searchParams])
  const directory =
    searchParams.get('vue') === 'annuaire' || hash === '#pays' || Object.values(filters).some(Boolean)

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-heading text-3xl font-bold tracking-tight text-fg sm:text-4xl">
          {t('Textes et ressources')}
        </h1>
        <p className="mt-2 max-w-2xl leading-7 text-fg-muted">
          {t("Textes officiels, organismes publics et services d'assistance juridique, en Haïti et dans les pays de la diaspora haïtienne.")}
        </p>
        <nav aria-label={t('Textes et ressources')} className="mt-5 flex max-w-2xl gap-3">
          <ViewLink to="/ressources" current={!directory} title="Textes haïtiens" text="Constitution, codes et lois en PDF" />
          <ViewLink to={DIRECTORY_URL} current={directory} title="Annuaire par pays" text="Organismes, aides et textes officiels" />
        </nav>
      </header>

      {directory ? <Directory filters={filters} setSearchParams={setSearchParams} /> : <LegalDocumentLibrary />}

      <section aria-labelledby="help-heading">
        <h2 id="help-heading" className="text-xl font-semibold text-fg">{t('Bien utiliser ces ressources')}</h2>
        <div className="mt-3 divide-y divide-line rounded-xl border border-line bg-surface">
          {HELP.map(({ question, answer }) => (
            <details key={question} className="group px-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3.5 font-medium text-fg [&::-webkit-details-marker]:hidden">
                {t(question)}
                <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-fg-muted group-open:rotate-180" />
              </summary>
              <p className="pb-4 text-sm leading-6 text-fg-muted">{t(answer)}</p>
            </details>
          ))}
        </div>
      </section>

      <LegalDisclaimer />
    </div>
  )
}
