import {
  ArrowRight,
  BookOpen,
  Check,
  Search,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useT } from '../lib/i18n.js'
import { legalResources } from '../data/legalResources.js'
import { COUNTRIES } from '../data/resourceTaxonomy.js'
import { useAssistantAccess } from '../hooks/useAssistantAccess.js'
import CountryFlag from '../components/ui/CountryFlag.jsx'
import { CORPUS } from '../lib/engines.js'
import { ACCOUNT_TYPES } from '../lib/registration.js'
import { countByCountry } from '../lib/resourceFilters.js'

const COUNTS = countByCountry(legalResources)

const SECONDARY_LINK =
  'mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-sm font-semibold text-fg transition hover:bg-hover'

/**
 * Opens the assistant and sends the question right away (`send: true`), so the
 * visitor does not have to submit it a second time. The answer comes from the
 * real RAG (sources, warnings), never from a simulation.
 */
function useSendAndNavigate() {
  const navigate = useNavigate()
  return function handleSend(text) {
    const prompt = text.trim()
    if (prompt) navigate('/assistant', { state: { prompt, send: true } })
  }
}

/** Hero composer — textarea + send button */
function HeroComposer({ onSubmit }) {
  const t = useT()
  const [draft, setDraft] = useState('')
  const [focused, setFocused] = useState(false)

  function submit() {
    if (draft.trim()) onSubmit(draft)
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      aria-label={t('Décrire une situation juridique')}
    >
      <label htmlFor="hero-prompt" className="sr-only">
        {t('Votre question juridique')}
      </label>
      <div
        className={`relative overflow-hidden rounded-2xl border bg-surface transition-colors ${
          focused ? 'border-primary ring-2 ring-primary/30' : 'border-line-field'
        }`}
      >
        <textarea
          id="hero-prompt"
          rows={1}
          value={draft}
          placeholder={t('Posez votre question juridique…')}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            }
          }}
          onInput={(e) => {
            const el = e.target
            el.style.height = 'auto'
            el.style.height = `${el.scrollHeight}px`
          }}
          style={{ resize: 'none', overflow: 'hidden' }}
          className="block max-h-[30dvh] min-h-20 w-full sm:min-h-[56px] bg-transparent px-5 py-4 pr-14 text-base leading-6 text-fg outline-none placeholder:text-fg-subtle"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label={t('Envoyer la question')}
          className={`absolute bottom-2.5 right-2.5 grid size-9 place-items-center pointer-coarse:size-11 rounded-full transition-all duration-150 ${
            draft.trim()
              ? 'cursor-pointer bg-primary text-on-primary hover:bg-primary-hover'
              : 'cursor-not-allowed bg-surface-2 text-fg-subtle'
          }`}
        >
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 flex flex-col items-center justify-between gap-2 text-xs text-fg-muted sm:flex-row">
        <p className="hidden pointer-fine:block">{t('Entrée pour envoyer · Shift+Entrée pour un saut de ligne')}</p>
        <p className="text-center sm:text-right">{t('Évitez de saisir des noms, adresses ou numéros de dossier.')}</p>
      </div>
    </form>
  )
}

/** Promise and main input. */
function Hero() {
  const t = useT()
  const handleSend = useSendAndNavigate()
  const { signInRequired } = useAssistantAccess()

  return (
    <section aria-labelledby="hero-heading" className="py-4 sm:py-10">
      <div className="mx-auto w-full max-w-2xl text-center">
        <h1 id="hero-heading" className="text-balance text-3xl font-bold leading-[1.15] tracking-tight sm:text-4xl lg:text-5xl">
          {t('Comprendre le droit haïtien, texte de loi à l’appui.')}
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-pretty text-base leading-7 text-fg-muted">
          {t('Posez votre question en français ou en kreyòl. JuriPredict répond à partir de la Constitution et du Code pénal, et montre les articles sur lesquels il s’appuie.')}
        </p>
        <div id="analysis-start" className="mt-7 scroll-mt-24 sm:mt-10">
          <HeroComposer onSubmit={handleSend} />
        </div>
        {signInRequired && (
          <p className="mt-4 text-sm leading-6 text-fg-muted">
            {t('Un compte est nécessaire pour recevoir une réponse. La recherche et les textes sont accessibles sans compte.')}{' '}
            <Link to="/inscription" className="font-semibold text-link hover:underline">{t('Créer un compte')}</Link>
          </p>
        )}
      </div>
    </section>
  )
}

const STEPS = [
  { title: 'Posez votre question', text: 'Décrivez la situation avec vos mots, sans nom ni numéro de dossier.' },
  { title: 'Lisez la réponse', text: 'Une explication en langage courant, avec son niveau de fiabilité indiqué en tête.' },
  { title: 'Vérifiez le texte', text: 'Chaque source citée s’ouvre avec l’extrait de loi et ce que l’on sait de son statut.' },
]

function HowItWorks() {
  const t = useT()
  return (
    <section aria-labelledby="how-heading" className="border-t border-line pt-8">
      <h2 id="how-heading" className="text-xl font-bold tracking-tight text-fg sm:text-2xl">{t('Comment ça marche')}</h2>
      <ol className="mt-6 grid gap-6 sm:grid-cols-3">
        {STEPS.map(({ title, text }, index) => (
          <li key={title} className="border-l-2 border-primary pl-4">
            <p className="text-sm font-semibold text-link" aria-hidden="true">{index + 1}</p>
            <h3 className="mt-1 font-semibold text-fg">{t(title)}</h3>
            <p className="mt-1.5 text-sm leading-6 text-fg-muted">{t(text)}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** What the assistant answers on, against what can only be read here. */
function Coverage() {
  const t = useT()
  return (
    <section aria-labelledby="coverage-heading" className="border-t border-line pt-8">
      <h2 id="coverage-heading" className="text-xl font-bold tracking-tight text-fg sm:text-2xl">{t('Ce que JuriPredict couvre')}</h2>
      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <div>
          <h3 className="font-semibold text-fg">{t('L’assistant répond sur')}</h3>
          <ul className="mt-2 space-y-1.5 text-base text-fg">
            {CORPUS.map((document) => (
              <li key={document} className="flex items-center gap-2">
                <Check size={16} aria-hidden="true" className="shrink-0 text-link" /> {t(document)}
              </li>
            ))}
          </ul>
          <Link to="/base-juridique" className={SECONDARY_LINK}>
            <Search size={15} aria-hidden="true" /> {t('Rechercher un article')}
          </Link>
        </div>
        <div>
          <h3 className="font-semibold text-fg">{t('Vous pouvez aussi consulter')}</h3>
          <p className="mt-2 text-sm leading-6 text-fg-muted">
            {t('Le Code civil, le Code fiscal et le Code des douanes haïtiens, ainsi que des ressources de France, des États-Unis et du Canada. L’assistant ne répond pas encore sur ces textes.')}
          </p>
          <Link to="/ressources" className={SECONDARY_LINK}>
            <BookOpen size={15} aria-hidden="true" /> {t('Voir les textes haïtiens')}
          </Link>
        </div>
      </div>
    </section>
  )
}

/** Country quick-access strip */
function CountryStrip() {
  const t = useT()
  const featured = COUNTRIES.filter(({ code }) => COUNTS[code] && code !== 'INT').slice(0, 5)
  if (!featured.length) return null
  return (
    <section aria-labelledby="country-strip-heading" className="border-t border-line pt-8">
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 id="country-strip-heading" className="text-xl font-bold tracking-tight text-fg sm:text-2xl">{t('Ressources par pays')}</h2>
        <Link to="/ressources?vue=annuaire" className="tap gap-1.5 text-sm font-semibold text-link hover:underline">
          {t('Tout voir')} <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {featured.map(({ code, label }) => (
          <li key={code}>
            <Link
              to={`/ressources?pays=${code}`}
              className="flex h-full flex-col items-start rounded-2xl border border-line bg-surface p-4 transition hover:border-primary/50 hover:bg-hover"
            >
              <CountryFlag code={code} className="h-6" />
              <span className="mt-2 text-sm font-semibold text-fg">{t(label)}</span>
              <span className="text-sm text-fg-muted">{COUNTS[code]} {t('ressources')}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Audiences() {
  const t = useT()
  return (
    <section aria-labelledby="audiences-heading" className="border-t border-line pt-8">
      <h2 id="audiences-heading" className="text-xl font-bold tracking-tight text-fg sm:text-2xl">{t('Pour qui ?')}</h2>
      <dl className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
        {ACCOUNT_TYPES.map(({ id, label, description }) => (
          <div key={id}>
            <dt className="font-semibold text-fg">{t(label)}</dt>
            <dd className="mt-1 text-sm leading-6 text-fg-muted">{t(description)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function Limits() {
  const t = useT()
  return (
    <section aria-labelledby="limits-heading" className="border-t border-line pt-8">
      <h2 id="limits-heading" className="text-xl font-bold tracking-tight text-fg sm:text-2xl">
        {t('JuriPredict informe, il ne remplace pas un avocat')}
      </h2>
      <p className="mt-3 max-w-3xl text-base leading-7 text-fg-muted">
        {t('Les réponses sont produites par une intelligence artificielle et peuvent être fausses ou incomplètes. Vérifiez toujours le texte officiel et consultez un professionnel avant d’agir.')}
      </p>
      <Link to="/avertissement-juridique" className="tap mt-3 text-sm font-semibold text-link hover:underline">
        {t('Lire l’avertissement juridique')}
      </Link>
    </section>
  )
}

export default function HomePage() {
  return (
    <div className="space-y-10 sm:space-y-12 lg:space-y-14">
      <Hero />
      <HowItWorks />
      <Coverage />
      <CountryStrip />
      <Audiences />
      <Limits />
    </div>
  )
}
