import {
  BookOpenCheck,
  CircleHelp,
  Globe2,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useT } from '../lib/i18n.js'
import LegalDisclaimer from '../components/layout/LegalDisclaimer.jsx'
import ResourceCard from '../components/resources/ResourceCard.jsx'
import LegalDocumentLibrary from '../components/resources/LegalDocumentLibrary.jsx'
import { ActiveFilters, CountrySelector, FilterFields } from '../components/resources/ResourceFilters.jsx'
import { CountryContext, EmptyResults, ThemeDirectory } from '../components/resources/ResourceSections.jsx'
import { legalResources } from '../data/legalResources.js'
import { COUNTRIES, COUNTRY_BY_CODE } from '../data/resourceTaxonomy.js'
import {
  activeFilterCount,
  countByCountry,
  EMPTY_FILTERS,
  filterResources,
  parseFilters,
  toSearchParams,
} from '../lib/resourceFilters.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

const PAGE_SIZE = 12
const COUNTS = countByCountry(legalResources)
const COUNTRY_TOTAL = COUNTRIES.filter(({ code }) => code !== 'INT' && COUNTS[code]).length

const questions = [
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
    question: "Que signifie « lien vérifié » ?",
    answer:
      "Que l'adresse officielle répondait à la date indiquée. Cela ne garantit ni l'exactitude ni l'actualité du contenu : vérifiez toujours la version et la date des textes sur le site de l'organisme.",
  },
]

export default function RessourcesPage() {
  const t = useT()
  useDocumentTitle(t('Ressources'))
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => parseFilters(searchParams), [searchParams])
  const results = useMemo(() => filterResources(legalResources, filters), [filters])
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filterCount = activeFilterCount(filters)
  const hasCriteria = filterCount > 0 || Boolean(filters.q)

  // replace: typing in the search box should not create one history entry per key.
  function update(partial, replaceAll = false, replace = false) {
    const next = replaceAll ? { ...EMPTY_FILTERS, ...partial } : { ...filters, ...partial }
    if ('country' in partial && partial.country !== filters.country && !('region' in partial))
      next.region = ''
    setSearchParams(toSearchParams(next), { replace, preventScrollReset: true })
    setVisible(PAGE_SIZE)
  }

  const reset = () => update(EMPTY_FILTERS, true)

  return (
    <div className="space-y-10 sm:space-y-14">

      {/* ── Hero header ── */}
      <header className="relative overflow-hidden rounded-[2.5rem] bg-navy text-white shadow-[0_28px_60px_rgba(11,25,48,0.32)]">
        {/* Background gradient */}
        <div
          className="pointer-events-none absolute inset-0"
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(circle at 15% 20%, rgba(18,199,176,0.16) 0%, transparent 45%), radial-gradient(circle at 85% 85%, rgba(36,87,230,0.20) 0%, transparent 40%)',
          }}
        />
        <div className="relative px-6 py-12 sm:px-10 sm:py-16">
          {/* Badge */}
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-widest text-info">
            <Sparkles size={13} aria-hidden="true" />
            {t('Bibliothèque juridique')}
          </div>

          <h1 className="max-w-3xl font-heading text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
            {t('Vos droits, selon le pays où vous vivez')}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300">
            {t(
              "Textes officiels, organismes publics et services d'assistance juridique, en Haïti et dans les pays de la diaspora haïtienne.",
            )}
          </p>

          {/* Prominent search bar */}
          <form
            role="search"
            className="mt-8 max-w-2xl"
            onSubmit={(event) => event.preventDefault()}
          >
            <label htmlFor="resource-search" className="sr-only">
              {t('Rechercher une ressource juridique')}
            </label>
            <div className="relative">
              <Search
                size={22}
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="resource-search"
                type="search"
                value={filters.q}
                onChange={(event) => update({ q: event.target.value }, false, true)}
                placeholder={t('Rechercher une loi, un code, un article, une ressource…')}
                className="h-14 w-full rounded-2xl border border-white/15 bg-white pl-12 pr-5 text-base text-slate-800 shadow-[0_8px_32px_-8px_rgba(0,0,0,0.5)] outline-none placeholder:text-slate-400 transition focus:ring-4 focus:ring-info/30 focus:border-white/30"
              />
            </div>
          </form>

          {/* Stats chips */}
          <dl className="mt-5 flex flex-wrap gap-2 text-xs text-slate-300">
            <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <dt className="sr-only">{t('Ressources')}</dt>
              <dd>
                <strong className="text-white">{legalResources.length}</strong> {t('ressources')}
              </dd>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <dt className="sr-only">{t('Pays')}</dt>
              <dd>
                <strong className="text-white">{COUNTRY_TOTAL}</strong> {t('pays + international')}
              </dd>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <dt className="sr-only">{t('Vérification')}</dt>
              <dd>{t('Liens vérifiés le 1er novembre 2026')}</dd>
            </div>
          </dl>
        </div>
      </header>

      <LegalDocumentLibrary />

      {/* ── Country selector ── */}
      <section id="pays" aria-labelledby="country-heading" className="scroll-mt-24 space-y-4">
        <div>
          <h2 id="country-heading" className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            {t('Où vivez-vous ?')}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {t('Choisissez votre pays de résidence pour voir les ressources de votre juridiction.')}
          </p>
        </div>
        <CountrySelector value={filters.country} counts={COUNTS} onChange={(country) => update({ country })} />
        <CountryContext filters={filters} onChange={update} />
      </section>

      {!hasCriteria && <ThemeDirectory onChange={update} />}

      {/* ── Results ── */}
      <section
        aria-labelledby="results-heading"
        className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8"
      >
        <aside aria-label={t('Filtres')} className="lg:sticky lg:top-6 lg:self-start">
          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            aria-controls="resource-filters"
            className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-navy-2 px-4 py-3 text-sm font-semibold text-white lg:hidden"
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal size={16} aria-hidden="true" /> {t('Filtres')}
            </span>
            {filterCount > 0 && (
              <span className="rounded-full bg-brand px-2 py-0.5 text-xs text-white">
                {filterCount}
              </span>
            )}
          </button>
          <div
            id="resource-filters"
            className={`${filtersOpen ? 'mt-3 block' : 'hidden'} rounded-2xl border border-white/10 bg-navy-2 p-4 lg:mt-0 lg:block lg:border-0 lg:bg-transparent lg:p-0`}
          >
            <h2 className="mb-4 hidden text-sm font-semibold uppercase tracking-wide text-slate-400 lg:block">
              {t('Affiner')}
            </h2>
            <FilterFields filters={filters} onChange={update} />
          </div>
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="flex flex-col gap-3">
            <h2
              id="results-heading"
              className="text-xl font-bold tracking-tight text-white sm:text-2xl"
            >
              {t(hasCriteria ? 'Résultats' : 'Toutes les ressources')}
            </h2>
            <p aria-live="polite" className="text-sm text-slate-400">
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
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
                    className="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-brand hover:text-brand"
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

      {/* ── Using resources tips ── */}
      <section aria-labelledby="using-heading">
        <h2 id="using-heading" className="mb-5 text-xl font-bold tracking-tight text-white sm:text-2xl">
          {t('Bien utiliser ces ressources')}
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <article className="rounded-2xl border border-white/10 bg-navy-2 p-6 shadow-sm transition hover:shadow-md hover:shadow-black/20">
            <Globe2 className="text-brand" size={22} aria-hidden="true" />
            <h3 className="mt-3 font-semibold text-white">{t('La bonne juridiction')}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {t(
                "Les règles changent d'un pays à l'autre, et parfois d'un État ou d'une province à l'autre. Partez toujours de votre lieu de résidence.",
              )}
            </p>
          </article>
          <article className="rounded-2xl border border-white/10 bg-navy-2 p-6 shadow-sm transition hover:shadow-md hover:shadow-black/20">
            <BookOpenCheck className="text-brand" size={22} aria-hidden="true" />
            <h3 className="mt-3 font-semibold text-white">{t('Vérifiez les sources')}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {t(
                "Contrôlez la date et la version des textes sur le site officiel. Un texte ancien n'est pas forcément toujours en vigueur.",
              )}
            </p>
            <Link
              to="/base-juridique"
              className="mt-3 inline-flex text-sm font-semibold text-brand hover:underline"
            >
              {t('Parcourir la base juridique')}
            </Link>
          </article>
          <article className="rounded-2xl border border-amber-500/20 bg-amber-900/15 p-6 shadow-sm">
            <ShieldAlert className="text-warn" size={22} aria-hidden="true" />
            <h3 className="mt-3 font-semibold text-white">{t('Protégez vos données')}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              {t(
                "Ne partagez ni noms, ni numéros de dossier, ni adresses dans vos recherches ou vos questions à l'assistant.",
              )}
            </p>
          </article>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section aria-labelledby="faq-heading" className="space-y-3">
        <div className="flex items-center gap-2">
          <CircleHelp className="text-info" size={20} aria-hidden="true" />
          <h2 id="faq-heading" className="text-xl font-semibold text-white">
            {t('Questions fréquentes')}
          </h2>
        </div>
        {questions.map(({ question, answer }) => (
          <details
            key={question}
            className="group rounded-xl border border-white/10 bg-navy-2 p-5 transition hover:border-brand/30 hover:shadow-sm hover:shadow-black/20"
          >
            <summary className="cursor-pointer font-semibold text-white">{t(question)}</summary>
            <p className="mt-3 text-sm leading-6 text-slate-400">{t(answer)}</p>
          </details>
        ))}
      </section>

      <LegalDisclaimer />
    </div>
  )
}
