import {
  ArrowRight,
  BookOpen,
  FileText,
  Gavel,
  Globe2,
  MessageSquareText,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAnalysis } from '../context/useAnalysis.js'
import { analyzeCaseMock } from '../services/api.js'
import { useT } from '../lib/i18n.js'
import { legalResources } from '../data/legalResources.js'
import { COUNTRIES } from '../data/resourceTaxonomy.js'
import CountryFlag from '../components/ui/CountryFlag.jsx'
import { CORPUS } from '../lib/engines.js'
import { countByCountry } from '../lib/resourceFilters.js'

const COUNTS = countByCountry(legalResources)

const SUGGESTIONS = [
  {
    icon: Scale,
    text: 'Que prévoit la Constitution haïtienne concernant les droits fondamentaux ?',
  },
  {
    icon: Gavel,
    text: 'Quelles sont les peines prévues pour le vol dans le Code pénal haïtien ?',
  },
  {
    icon: ShieldCheck,
    text: "Quels droits a une personne pendant une procédure judiciaire en Haïti ?",
  },
  {
    icon: FileText,
    text: 'Comment analyser un contrat selon le droit civil haïtien ?',
  },
]

const FEATURES = [
  {
    icon: Scale,
    title: 'Accessibilité juridique',
    text: 'Des explications claires, pensées pour tous les publics.',
  },
  {
    icon: ShieldCheck,
    title: 'IA responsable',
    text: 'Sources citées, limites signalées, jamais de certitude inventée.',
  },
  {
    icon: Globe2,
    title: 'Portée internationale',
    text: 'Le droit haïtien, comparé à la France, aux États-Unis et au Canada.',
  },
]

/** Navigate to conversation after sending message from HomePage */
function useSendAndNavigate() {
  const navigate = useNavigate()
  const { setFacts, setResult, setStatus } = useAnalysis()
  return function handleSend(text) {
    const q = text.trim()
    if (!q) return
    setFacts(q)
    setResult(null)
    setStatus('loading')
    navigate('/resultat')
    analyzeCaseMock(q).then((result) => {
      setResult(result)
      setStatus(result.status === 'insufficient_information' ? 'insufficient' : 'success')
    }).catch(() => setStatus('error'))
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
        className={`relative overflow-hidden rounded-[1.75rem] bg-white transition-all duration-200 ${
          focused
            ? 'ring-2 ring-[#12C7B0] ring-offset-2 ring-offset-[#0B1930] shadow-[0_8px_32px_-8px_rgba(0,0,0,0.5)]'
            : 'shadow-[0_8px_32px_-8px_rgba(0,0,0,0.3)]'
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
          className="block max-h-[30dvh] min-h-[56px] w-full bg-transparent px-5 py-4 pr-14 text-base leading-6 text-slate-800 outline-none placeholder:text-slate-400"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label={t('Envoyer la question')}
          className={`absolute bottom-2.5 right-2.5 grid size-9 place-items-center rounded-full transition-all duration-150 ${
            draft.trim()
              ? 'bg-[#2457E6] text-white shadow-[0_4px_12px_rgba(36,87,230,0.4)] hover:bg-[#1d49c6] cursor-pointer'
              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
          }`}
        >
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 flex flex-col items-center justify-between gap-2 text-xs text-slate-400 sm:flex-row">
        <p>{t('Entrée pour envoyer · Shift+Entrée pour un saut de ligne')}</p>
        <p className="text-center sm:text-right">{t('Évitez de saisir des noms, adresses ou numéros de dossier.')}</p>
      </div>
    </form>
  )
}

/** Clickable suggestion chips */
function SuggestionGrid({ onSelect }) {
  const t = useT()
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {SUGGESTIONS.map(({ icon: Icon, text }) => (
        <button
          key={text}
          type="button"
          onClick={() => onSelect(text)}
          className="group flex items-start gap-3 rounded-2xl border border-white/15 bg-white/5 p-4 text-left text-sm text-slate-200 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/10"
        >
          <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-xl bg-[#12C7B0]/15 text-[#12C7B0]">
            <Icon size={14} aria-hidden="true" />
          </span>
          <span className="leading-snug">{t(text)}</span>
        </button>
      ))}
    </div>
  )
}

/** Main hero section with conversational input */
function ConversationalHero() {
  const t = useT()
  const handleSend = useSendAndNavigate()

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative isolate overflow-hidden rounded-[2rem] bg-[#0B1930] px-4 py-9 text-white shadow-[0_28px_60px_rgba(11,25,48,0.35)] sm:rounded-[2.5rem] sm:px-10 sm:py-16 lg:py-20"
    >
      {/* Background gradient */}
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(18,199,176,0.15) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(36,87,230,0.18) 0%, transparent 50%)',
        }}
      />

      <div className="relative mx-auto w-full max-w-2xl text-center">
        {/* Badge */}
        <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200">
          <Sparkles size={14} className="text-[#12C7B0]" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-white">JuriPredict AI</strong>
            {' · '}
            {t('spécialiste du droit haïtien')}
          </span>
        </div>

        {/* Title */}
        <h1
          id="hero-heading"
          className="text-balance text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl"
          style={{ lineHeight: 1.1 }}
        >
          {t('Comment puis-je vous aider')}
          <span className="mt-1 block text-[#12C7B0]">{t("aujourd'hui ?")}</span>
        </h1>

        <p className="mx-auto mt-5 max-w-lg text-base leading-7 text-slate-300">
          {t(
            'Explorez le droit, comprenez les textes juridiques et obtenez des réponses documentées grâce à JuriPredict AI.',
          )}
        </p>

        {/* Main input */}
        <div id="analysis-start" className="mt-7 scroll-mt-24 sm:mt-10">
          <HeroComposer onSubmit={handleSend} />
        </div>

        {/* Suggestions */}
        <div className="mt-7">
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-400">
            {t('Suggestions')}
          </p>
          <SuggestionGrid onSelect={handleSend} />
        </div>

        {/* Quick links */}
        <div className="mt-7 flex flex-wrap justify-center gap-2">
          <Link
            to="/assistant"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
          >
            <MessageSquareText size={15} aria-hidden="true" /> {t('Assistant IA')}
          </Link>
          <Link
            to="/ressources"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
          >
            <BookOpen size={15} aria-hidden="true" /> {t('Bibliothèque juridique')}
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
    <section
      aria-labelledby="country-strip-heading"
      className="rounded-[2rem] bg-[#0B1930] p-5 text-white shadow-[0_12px_32px_rgba(11,25,48,0.10)] sm:p-6"
    >
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#12C7B0]">
            {t('Haïti et la diaspora')}
          </p>
          <h2
            id="country-strip-heading"
            className="mt-1 text-lg font-bold tracking-tight text-white"
          >
            {t('Ressources par pays')}
          </h2>
        </div>
        <Link
          to="/ressources"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#12C7B0] hover:text-[#3dddcf]"
        >
          {t('Tout voir')} <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {featured.map(({ code, label }) => (
          <li key={code}>
            <Link
              to={`/ressources?pays=${code}`}
              className="flex h-full flex-col rounded-2xl border border-white/10 bg-white/5 p-4 transition duration-200 hover:-translate-y-0.5 hover:border-[#12C7B0]/50 hover:bg-white/8"
            >
              <CountryFlag code={code} className="h-6" />
              <span className="mt-2 text-sm font-semibold text-white">{t(label)}</span>
              <span className="text-xs text-slate-400">
                {COUNTS[code]} {t('ressources')}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Three feature cards */
function FeatureCards() {
  const t = useT()
  return (
    <section
      aria-labelledby="features-heading"
      className="rounded-[2rem] bg-white/5 p-5 sm:p-7"
    >
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#12C7B0]">
          {t('Une aide à la recherche')}
        </p>
        <h2
          id="features-heading"
          className="mt-2 text-xl font-bold tracking-tight text-white sm:text-2xl"
        >
          {t('Une analyse utile, sans perdre de vue les sources')}
        </h2>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <article
            key={title}
            className="group rounded-[1.5rem] border border-white/10 bg-[#122541] p-6 shadow-[0_8px_20px_rgba(0,0,0,0.15)] transition duration-200 hover:-translate-y-1 hover:border-[#12C7B0]/40 hover:shadow-[0_16px_32px_rgba(0,0,0,0.25)]"
          >
            <span className="grid size-11 place-items-center rounded-2xl bg-[#12C7B0]/10 text-[#12C7B0] ring-1 ring-inset ring-[#12C7B0]/20">
              <Icon size={20} aria-hidden="true" />
            </span>
            <h3 className="mt-4 font-semibold text-white">{t(title)}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">{t(text)}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

/** Corpus info section */
function CorpusInfo() {
  const t = useT()
  return (
    <section
      aria-labelledby="corpus-heading"
      className="rounded-[2rem] border border-white/10 bg-[#122541] p-5 sm:p-7"
    >
      <h2 id="corpus-heading" className="text-lg font-bold text-white">
        {t('Corpus juridiques disponibles')}
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
        {t(
          "L'assistant s'appuie sur les textes du droit haïtien. Les références de démonstration sont fictives et ne remplacent pas une source officielle.",
        )}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {CORPUS.map((document) => (
          <span
            key={document}
            className="rounded-full bg-white/5 px-3 py-1.5 text-sm font-medium text-slate-300 ring-1 ring-inset ring-white/10"
          >
            {document}
          </span>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link
          to="/assistant"
          className="inline-flex items-center gap-2 rounded-xl bg-[#2457E6] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(36,87,230,0.28)] transition hover:-translate-y-0.5 hover:bg-[#1d49c6]"
        >
          <MessageSquareText size={15} aria-hidden="true" />
          {t("Ouvrir l'assistant IA")}
        </Link>
        <Link
          to="/ressources"
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-white/20 hover:bg-white/10"
        >
          <BookOpen size={15} aria-hidden="true" />
          {t('Bibliothèque juridique')}
        </Link>
      </div>
    </section>
  )
}

export default function HomePage() {
  return (
    <div className="space-y-8 sm:space-y-10 lg:space-y-12">
      <ConversationalHero />
      <CountryStrip />
      <FeatureCards />
      <CorpusInfo />
    </div>
  )
}
