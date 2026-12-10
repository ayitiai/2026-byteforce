import { ArrowRight, BookOpenCheck, Globe2, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import SocialLinks from '../components/layout/SocialLinks.jsx'
import { useT } from '../lib/i18n.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

const principles = [
  {
    icon: BookOpenCheck,
    title: 'Traçabilité',
    text: 'Relier chaque information juridique aux textes utilisés et permettre de consulter les sources.',
  },
  {
    icon: ShieldCheck,
    title: 'Prudence',
    text: 'Présenter des pistes plutôt que des certitudes, signaler les incertitudes et les informations manquantes.',
  },
  {
    icon: Globe2,
    title: 'Juridiction',
    text: 'Distinguer le droit haïtien du droit des pays de résidence, sans présumer que les mêmes règles s’appliquent partout.',
  },
]

const team = [
  { name: 'Jhonsley Desulma', role: 'Tech lead du projet' },
  { name: 'Ralph Meus', role: 'Ingénieur IA et données' },
  { name: 'Gassendy John Rene', role: 'Développeur backend' },
]

export default function AboutPage() {
  const t = useT()
  useDocumentTitle(t('À propos'))
  return (
    <article className="mx-auto max-w-4xl space-y-12">
      <header className="border-b border-line pb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-link">{t('À propos')}</p>
        <h1 className="mt-3 font-heading text-3xl font-bold tracking-tight sm:text-5xl">JuriPredict AI</h1>
        <p className="mt-5 max-w-3xl text-base leading-8 text-fg sm:text-lg">
          {t('JuriPredict AI est un prototype LegalTech qui vise à rendre le droit plus accessible. Spécialisé d’abord dans le droit haïtien, il s’ouvre aux Haïtiens de la diaspora : comprendre ses droits et ses obligations dans son pays de résidence, et trouver les textes et organismes compétents.')}
        </p>
      </header>

      <section aria-labelledby="mission-heading" className="space-y-4 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <h2 id="mission-heading" className="font-heading text-xl font-bold text-fg sm:text-2xl">{t('Mission et vision')}</h2>
        <p className="leading-8 text-fg-muted">
          {t('L’utilisateur décrit une question en langage naturel ; la plateforme recherche les textes pertinents et présente une analyse explicable, accompagnée de références vérifiables. Les textes juridiques sont retrouvés avant la rédaction de la réponse.')}
        </p>
        <p className="leading-8 text-fg-muted">
          {t('JuriPredict est un outil d’information et d’aide à la recherche. Il ne remplace ni un avocat, ni un juge, ni une juridiction.')}
        </p>
      </section>

      <section aria-labelledby="principles-heading">
        <h2 id="principles-heading" className="font-heading text-xl font-bold text-fg sm:text-2xl">{t('Nos principes')}</h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-3">
          {principles.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-2xl border border-line bg-surface p-6">
              <span className="grid size-11 place-items-center rounded-xl bg-primary-soft text-link ring-1 ring-inset ring-primary/20">
                <Icon size={20} aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-semibold text-fg">{t(title)}</h3>
              <p className="mt-2 text-sm leading-7 text-fg-muted">{t(text)}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link to="/assistant" className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 font-semibold text-on-primary transition hover:bg-primary-hover">
          {t('Ouvrir l’assistant')} <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link to="/ressources" className="inline-flex items-center justify-center rounded-xl border border-line bg-surface px-5 py-3.5 font-semibold text-fg transition hover:border-primary/40 hover:bg-hover hover:text-link">
          {t('Consulter les ressources')}
        </Link>
      </div>

      <section
        id="byteforce"
        aria-labelledby="team-heading"
        className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-surface "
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
        <div className="p-6 sm:p-8">
          <h2 id="team-heading" className="font-heading text-xl font-bold text-fg sm:text-2xl">{t('Équipe ByteForce')}</h2>
          <ul className="mt-5 divide-y divide-line rounded-2xl border border-line bg-surface-2">
            {team.map(({ name, role }) => (
              <li key={name} className="flex flex-col gap-0.5 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <span className="font-medium text-fg">{name}</span>
                <span className="text-sm text-fg-muted">{t(role)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm leading-6 text-fg-muted">{t('Projet de hackathon — prototype en cours de développement.')}</p>
          <div className="mt-6 flex flex-wrap items-center gap-4 rounded-2xl bg-surface-2 px-5 py-4">
            <p className="text-sm font-semibold text-fg">{t('Suivre ByteForce')}</p>
            <SocialLinks />
          </div>
        </div>
      </section>
    </article>
  )
}
