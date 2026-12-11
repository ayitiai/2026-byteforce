import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import SocialLinks from '../components/layout/SocialLinks.jsx'
import { SERVICES } from '../data/services.js'
import { useT } from '../lib/i18n.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

// Names and titles are official: identical in every language, never translated.
const team = [
  { name: 'Desulma Jhonsley', role: 'CEO & Founder', initials: 'DJ' },
  { name: 'Ralph Meus', role: 'Co-Founder', initials: 'RM' },
  { name: 'Gassendy J. Rene', role: 'Co-Founder', initials: 'GR' },
]

const commitments = [
  {
    title: 'Clarté de l’information',
    text: 'Expliquer le droit avec des mots simples, en distinguant toujours l’explication du texte de loi.',
  },
  {
    title: 'Transparence sur les sources',
    text: 'Relier chaque information juridique aux textes utilisés et permettre de consulter les sources.',
  },
  {
    title: 'Accessibilité des ressources',
    text: 'Proposer une plateforme en français et en kreyòl, utilisable sur téléphone comme sur ordinateur.',
  },
  {
    title: 'Amélioration continue',
    text: 'Enrichir les textes disponibles et corriger les erreurs qui nous sont signalées.',
  },
  {
    title: 'Intelligence artificielle responsable',
    text: 'Présenter des pistes plutôt que des certitudes, signaler les incertitudes et les informations manquantes.',
  },
  {
    title: 'Respect des limites',
    text: 'Rappeler que l’assistance automatisée informe et ne remplace pas un professionnel du droit.',
  },
]

const HEADING = 'font-heading text-xl font-bold text-fg sm:text-2xl'

export default function AboutPage() {
  const t = useT()
  useDocumentTitle(t('À propos'))
  return (
    <article className="mx-auto max-w-4xl space-y-12">
      <header className="border-b border-line pb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-link">{t('À propos')}</p>
        <h1 className="mt-3 font-heading text-3xl font-bold tracking-tight sm:text-5xl">JuriPredict AI</h1>
        <p className="mt-5 max-w-3xl text-base leading-8 text-fg sm:text-lg">
          {t('Une plateforme LegalTech pour accéder au droit haïtien, rechercher les références juridiques et mieux comprendre les textes de loi.')}
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <section aria-labelledby="vision-heading" className="rounded-2xl border border-line bg-surface p-6">
          <h2 id="vision-heading" className={HEADING}>{t('Notre vision')}</h2>
          <p className="mt-3 leading-8 text-fg-muted">
            {t('Mettre l’information juridique à la portée du plus grand nombre grâce à des outils numériques accessibles et structurés.')}
          </p>
        </section>
        <section aria-labelledby="mission-heading" className="rounded-2xl border border-line bg-surface p-6">
          <h2 id="mission-heading" className={HEADING}>{t('Notre mission')}</h2>
          <p className="mt-3 leading-8 text-fg-muted">
            {t('Faciliter la recherche, l’accès et la compréhension des ressources juridiques haïtiennes à travers une plateforme numérique spécialisée.')}
          </p>
        </section>
      </div>

      <section aria-labelledby="why-heading">
        <h2 id="why-heading" className={HEADING}>{t('Pourquoi JuriPredict AI ?')}</h2>
        <p className="mt-3 leading-8 text-fg-muted">
          {t('Trouver le bon texte de loi et le comprendre reste difficile sans formation juridique. JuriPredict AI réunit la recherche, la consultation et l’explication des textes, pour les citoyens, les étudiants, les professionnels du droit et les organisations, en Haïti et dans la diaspora.')}
        </p>
      </section>

      <section aria-labelledby="services-heading">
        <h2 id="services-heading" className={HEADING}>{t('Ce que propose la plateforme')}</h2>
        <ul className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {SERVICES.map(({ to, title, text }) => (
            <li key={to}>
              <h3 className="font-semibold text-fg">{t(title)}</h3>
              <p className="mt-1 text-sm leading-6 text-fg-muted">{t(text)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="approach-heading" className="space-y-4 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <h2 id="approach-heading" className={HEADING}>{t('Notre approche')}</h2>
        <p className="leading-8 text-fg-muted">
          {t('La technologie est au service du texte de loi. La plateforme recherche d’abord les passages utiles, puis présente une explication qui renvoie aux articles cités. Elle est conçue pour signaler quand les textes disponibles ne suffisent pas.')}
        </p>
        <p className="leading-8 text-fg-muted">
          {t('JuriPredict est un outil d’information et d’aide à la recherche. Il ne remplace ni un avocat, ni un juge, ni une juridiction.')}
        </p>
      </section>

      <section aria-labelledby="team-heading">
        <h2 id="team-heading" className={HEADING}>{t('L’équipe derrière JuriPredict AI')}</h2>
        <p className="mt-3 leading-8 text-fg-muted">
          {t('Une équipe engagée dans la conception de solutions numériques qui rapprochent la technologie des besoins réels.')}
        </p>
        <ul className="mt-5 grid gap-4 sm:grid-cols-3">
          {team.map(({ name, role, initials }) => (
            <li key={name} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-col sm:p-6 sm:text-center">
              <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-primary-soft text-lg font-semibold text-link">
                {initials}
              </span>
              <div className="min-w-0">
                <h3 className="font-semibold text-fg">{name}</h3>
                <p lang="en" className="mt-0.5 text-sm text-fg-muted">{role}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="byteforce"
        aria-labelledby="byteforce-heading"
        className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-surface"
      >
        {/* The logo is drawn for a dark background (white « BYTE »). */}
        <div data-theme="dark" className="flex justify-center bg-sidebar px-6 py-5">
          <img
            src="/brand/byteforce-logo.webp"
            alt={t('ByteForce — Build, Innovate, Empower — Haïti')}
            width="960"
            height="602"
            loading="lazy"
            decoding="async"
            className="h-auto w-36"
          />
        </div>
        <div className="space-y-4 p-6 sm:p-8">
          <div>
            <h2 id="byteforce-heading" className={HEADING}>ByteForce</h2>
            <p className="mt-1 font-semibold text-link">{t('Concevoir la technologie qui répond aux enjeux d’aujourd’hui.')}</p>
          </div>
          <p className="leading-8 text-fg-muted">
            {t('ByteForce est une équipe entrepreneuriale engagée dans la conception et le développement de solutions numériques innovantes. Elle transforme des besoins concrets en produits accessibles, utiles et adaptés aux réalités de leurs utilisateurs, avec l’ambition de contribuer à l’innovation numérique en Haïti.')}
          </p>
          <p className="leading-8 text-fg-muted">
            {t('JuriPredict AI illustre cette vision : mettre la technologie au service de l’accès à l’information juridique et de la compréhension du droit haïtien.')}
          </p>
          <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-surface-2 px-5 py-4">
            <p className="text-sm font-semibold text-fg">{t('Suivre ByteForce')}</p>
            <SocialLinks />
          </div>
        </div>
      </section>

      <section aria-labelledby="commitments-heading">
        <h2 id="commitments-heading" className={HEADING}>{t('Nos engagements')}</h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {commitments.map(({ title, text }) => (
            <li key={title} className="rounded-2xl border border-line bg-surface p-6">
              <h3 className="font-semibold text-fg">{t(title)}</h3>
              <p className="mt-2 text-sm leading-7 text-fg-muted">{t(text)}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link to="/assistant" className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 font-semibold text-on-primary transition hover:bg-primary-hover">
          {t('Poser une question')} <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link to="/ressources" className="inline-flex items-center justify-center rounded-xl border border-line bg-surface px-5 py-3.5 font-semibold text-fg transition hover:border-primary/40 hover:bg-hover hover:text-link">
          {t('Consulter les ressources')}
        </Link>
      </div>
    </article>
  )
}
