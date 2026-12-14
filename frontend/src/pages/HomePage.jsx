import { ArrowRight, Check, Search } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DefinitionRows, MoreLink, Section, TeamList } from '../components/layout/Editorial.jsx'
import CountryFlag from '../components/ui/CountryFlag.jsx'
import { RESOURCE_COUNTS as COUNTS } from '../data/resourceCounts.js'
import { COUNTRIES } from '../data/resourceTaxonomy.js'
import { SERVICES } from '../data/services.js'
import { useAssistantAccess } from '../hooks/useAssistantAccess.js'
import { CORPUS } from '../lib/engines.js'
import { useT } from '../lib/i18n.js'

const [ASSISTANT, SEARCH, RESOURCES, LIBRARY] = SERVICES

/** What the platform is, in one sentence, and the two ways in. */
function Hero() {
  const t = useT()
  const { signInRequired } = useAssistantAccess()
  return (
    <section aria-labelledby="hero-heading" className="animate-rise-in pb-6 text-center sm:py-16 lg:py-20">
      <p className="text-sm font-medium tracking-wide text-link">JuriPredict AI</p>
      <h1 id="hero-heading" className="ed-display mx-auto mt-5 max-w-4xl text-fg">
        {t('Le droit haïtien, plus accessible et mieux documenté.')}
      </h1>
      <p className="ed-lead mx-auto mt-6 max-w-2xl text-fg-muted">
        {t('Explorez les ressources juridiques, recherchez les références pertinentes et accédez à des explications structurées pour mieux comprendre le droit haïtien.')}
      </p>
      <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link to="/assistant" className="btn btn-primary">{t('Accéder à JuriPredict AI')}</Link>
        <Link to="/#fonctionnalites" className="btn btn-secondary">{t('Découvrir la plateforme')}</Link>
      </div>
      {signInRequired && (
        <p className="mx-auto mt-6 max-w-xl text-sm leading-6 text-fg-muted">
          {t('Un compte est nécessaire pour recevoir une réponse. La recherche et les textes sont accessibles sans compte.')}
          <br />
          <Link to="/inscription" className="tap font-medium text-link hover:underline">{t('Créer un compte')}</Link>
        </p>
      )}
    </section>
  )
}

function Purpose() {
  const t = useT()
  return (
    <Section headingId="purpose-heading" title={t('Une nouvelle approche de l’accès au droit.')}>
      <p className="ed-lead text-fg">
        {t('Vous partez d’une question ou d’un simple mot. Vous arrivez au texte : l’article, sa source et ce que l’on sait de son statut.')}
      </p>
      <p className="mt-5 text-base leading-7 text-fg-muted">
        {t('Trouver le bon texte de loi et le comprendre reste difficile sans formation juridique. JuriPredict AI réunit la recherche, la consultation et l’explication des textes, pour les citoyens, les étudiants, les professionnels du droit et les organisations, en Haïti et dans la diaspora.')}
      </p>
    </Section>
  )
}

/**
 * Opens the assistant and sends the question right away (`send: true`), so the
 * visitor does not have to submit it a second time. The answer comes from the
 * real RAG (sources, warnings), never from a simulation.
 */
function AskForm() {
  const t = useT()
  const navigate = useNavigate()
  const [draft, setDraft] = useState('')
  const empty = !draft.trim()

  function submit() {
    if (!empty) navigate('/assistant', { state: { prompt: draft.trim(), send: true } })
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
      aria-label={t('Décrire une situation juridique')}
    >
      <label htmlFor="hero-prompt" className="sr-only">{t('Votre question juridique')}</label>
      <div className="relative rounded-2xl border border-line-field bg-surface transition-colors focus-within:border-primary">
        <textarea
          id="hero-prompt"
          rows={2}
          value={draft}
          placeholder={t('Posez votre question juridique…')}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              submit()
            }
          }}
          className="block field-sizing-content max-h-[30dvh] min-h-28 w-full resize-none bg-transparent px-5 pb-14 pt-4 text-base leading-6 text-fg outline-none placeholder:text-fg-subtle"
        />
        <button
          type="submit"
          disabled={empty}
          aria-label={t('Envoyer la question')}
          className={`absolute bottom-3 right-3 grid size-10 place-items-center rounded-full transition-colors pointer-coarse:size-11 ${
            empty ? 'bg-surface-2 text-fg-subtle' : 'bg-primary text-on-primary hover:bg-primary-hover'
          }`}
        >
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
      <p className="mt-2.5 text-sm leading-6 text-fg-muted">{t('Évitez de saisir des noms, adresses ou numéros de dossier.')}</p>
    </form>
  )
}

function SearchForm() {
  const t = useT()
  const navigate = useNavigate()
  const inputRef = useRef(null)
  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        const text = inputRef.current.value.trim()
        if (text) navigate(`/base-juridique?q=${encodeURIComponent(text)}`)
        else inputRef.current.focus()
      }}
    >
      <label htmlFor="home-search" className="sr-only">{t('Rechercher dans les articles')}</label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-fg-subtle" />
          <input
            ref={inputRef}
            id="home-search"
            type="search"
            placeholder={t('Ex. : vol, liberté d’expression, élections…')}
            className="field h-13! w-full pl-12! text-base!"
          />
        </div>
        <button type="submit" className="btn btn-secondary">{t('Rechercher')}</button>
      </div>
    </form>
  )
}

function CountryList() {
  const t = useT()
  const featured = COUNTRIES.filter(({ code }) => COUNTS[code] && code !== 'INT').slice(0, 5)
  return (
    <ul className="divide-y divide-line border-y border-line">
      {featured.map(({ code, label }) => (
        <li key={code}>
          <Link to={`/ressources?pays=${code}`} className="group flex min-h-14 items-center gap-4 transition-colors hover:bg-hover">
            <CountryFlag code={code} className="h-4" />
            <span className="font-medium text-fg">{t(label)}</span>
            <span className="ml-auto text-sm text-fg-muted">{COUNTS[code]} {t('ressources')}</span>
            <ArrowRight size={16} aria-hidden="true" className="mr-1 text-fg-subtle group-hover:text-link" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** One feature: what it does, then the thing itself, ready to use. */
function Feature({ service, action, children }) {
  const t = useT()
  return (
    <li className="grid gap-x-12 gap-y-6 py-10 sm:py-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
      <div className="max-w-md">
        <h3 className="font-heading text-xl font-semibold tracking-tight text-fg sm:text-2xl">{t(service.title)}</h3>
        <p className="mt-3 leading-7 text-fg-muted">{t(service.text)}</p>
        {children && <MoreLink to={service.to} className="mt-4">{t(action)}</MoreLink>}
      </div>
      <div className="min-w-0">{children ?? <MoreLink to={service.to}>{t(action)}</MoreLink>}</div>
    </li>
  )
}

function Features() {
  const t = useT()
  return (
    <section id="fonctionnalites" aria-labelledby="features-heading" className="scroll-mt-20 border-t border-line pt-10 sm:pt-14">
      <h2 id="features-heading" className="ed-heading max-w-2xl text-fg">{t('Ce que vous pouvez faire avec JuriPredict AI')}</h2>
      <ul className="divide-y divide-line">
        <Feature service={ASSISTANT} action="Découvrir l’assistant"><AskForm /></Feature>
        <Feature service={SEARCH} action="Explorer la recherche"><SearchForm /></Feature>
        <Feature service={RESOURCES} action="Consulter les ressources"><CountryList /></Feature>
        <Feature service={LIBRARY} action="Voir mes enregistrements" />
      </ul>
    </section>
  )
}

/** What the assistant answers on, against what can only be read here. */
function Coverage() {
  const t = useT()
  return (
    <section aria-labelledby="coverage-heading" className="border-t border-line pt-10 sm:pt-14">
      <h2 id="coverage-heading" className="ed-heading text-fg">{t('Ce que JuriPredict couvre')}</h2>
      <div className="mt-8 grid gap-x-12 gap-y-10 md:grid-cols-2">
        <div>
          <h3 className="font-semibold text-fg">{t('L’assistant répond sur')}</h3>
          <ul className="mt-3 space-y-2 text-base text-fg">
            {CORPUS.map((document) => (
              <li key={document} className="flex items-center gap-2.5">
                <Check size={16} aria-hidden="true" className="shrink-0 text-link" /> {t(document)}
              </li>
            ))}
          </ul>
          <MoreLink to="/base-juridique" className="mt-4">{t('Rechercher un article')}</MoreLink>
        </div>
        <div>
          <h3 className="font-semibold text-fg">{t('Vous pouvez aussi consulter')}</h3>
          <p className="mt-3 max-w-md leading-7 text-fg-muted">
            {t('Le Code civil, le Code fiscal et le Code des douanes haïtiens, ainsi que des ressources de France, des États-Unis et du Canada. Ces textes sont proposés à la lecture : l’assistant ne s’en sert pas pour répondre.')}
          </p>
          <MoreLink to="/ressources" className="mt-4">{t('Voir les textes haïtiens')}</MoreLink>
        </div>
      </div>
    </section>
  )
}

/** The path of a question, from the user to the sources shown with the answer. */
const STEPS = [
  { title: 'Posez votre question', text: 'Décrivez la situation avec vos mots, sans nom ni numéro de dossier.' },
  { title: 'Recherche dans les textes', text: 'Le service cherche, dans les textes haïtiens que l’assistant connaît, les articles liés à votre question.' },
  { title: 'Sélection des passages', text: 'Les passages les plus proches de la question sont retenus pour construire la réponse.' },
  { title: 'Rédaction de la réponse', text: 'L’intelligence artificielle rédige une explication en langage courant à partir de ces passages, avec son niveau de fiabilité indiqué en tête.' },
  { title: 'Vérifiez le texte', text: 'Chaque source citée s’ouvre avec l’extrait de loi et ce que l’on sait de son statut.' },
]

function HowItWorks() {
  const t = useT()
  return (
    <Section headingId="how-heading" title={t('Comment fonctionne JuriPredict ?')}>
      <ol className="divide-y divide-line">
        {STEPS.map(({ title, text }, index) => (
          <li key={title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 py-5 first:pt-0 last:pb-0">
            <span aria-hidden="true" className="font-heading text-lg font-medium text-link tabular-nums">{index + 1}</span>
            <div>
              <h3 className="font-medium text-fg">{t(title)}</h3>
              <p className="mt-1.5 leading-7 text-fg-muted">{t(text)}</p>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  )
}

function Approach() {
  const t = useT()
  return (
    <Section headingId="approach-heading" title={t('Notre approche de l’information juridique')}>
      <DefinitionRows
        items={[
          { title: t('Transparence sur les sources'), text: t('Relier chaque information juridique aux textes utilisés et permettre de consulter les sources.') },
          { title: t('Clarté de l’information'), text: t('Expliquer le droit avec des mots simples, en distinguant toujours l’explication du texte de loi.') },
          { title: t('Applicabilité des textes'), text: t('Un texte peut avoir été modifié ou abrogé : vérifiez sa version et sa date avant de vous y fier.') },
          { title: t('Intelligence artificielle responsable'), text: t('Présenter des pistes plutôt que des certitudes, signaler les incertitudes et les informations manquantes.') },
        ]}
      />
      <div role="note" className="mt-8 border-l-2 border-warning pl-5">
        <h3 className="font-semibold text-fg">{t('JuriPredict informe, il ne remplace pas un avocat')}</h3>
        <p className="mt-1.5 leading-7 text-fg-muted">
          {t('Les réponses sont produites par une intelligence artificielle et peuvent être fausses ou incomplètes. Vérifiez toujours le texte officiel et consultez un professionnel avant d’agir.')}
        </p>
        <MoreLink to="/avertissement-juridique" className="mt-2">{t('Lire l’avertissement juridique')}</MoreLink>
      </div>
    </Section>
  )
}

function About() {
  const t = useT()
  return (
    <Section headingId="about-heading" title={t('À propos de JuriPredict AI')}>
      <p className="ed-lead text-fg">
        {t('Mettre l’information juridique à la portée du plus grand nombre grâce à des outils numériques accessibles et structurés.')}
      </p>
      <MoreLink to="/a-propos" className="mt-5">{t('En savoir plus')}</MoreLink>
    </Section>
  )
}

function Founders() {
  const t = useT()
  return (
    <Section headingId="founders-heading" title={t('ByteForce, l’équipe fondatrice')}>
      <p className="leading-7 text-fg-muted">
        {t('Une équipe engagée dans la conception de solutions numériques qui rapprochent la technologie des besoins réels.')}
      </p>
      <TeamList className="mt-6" />
      <MoreLink to="/a-propos#byteforce" className="mt-5">{t('Découvrir ByteForce')}</MoreLink>
    </Section>
  )
}

export default function HomePage() {
  return (
    <div className="space-y-16 sm:space-y-20 lg:space-y-24">
      <Hero />
      <Purpose />
      <Features />
      <Coverage />
      <HowItWorks />
      <Approach />
      <About />
      <Founders />
    </div>
  )
}
