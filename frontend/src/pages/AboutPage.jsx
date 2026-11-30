import { ArrowRight, BookOpenCheck, Globe2, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useT } from '../lib/i18n.js'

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
  { name: 'Desulma Jhonsley', role: 'Développeur frontend' },
  { name: 'Ralph Meus', role: 'Ingénieur IA et données' },
  { name: 'Gassendy John Rene', role: 'Développeur backend' },
]

export default function AboutPage() {
  const t = useT()
  return (
    <article className="mx-auto max-w-4xl space-y-12">
      <header className="rounded-[2rem] bg-[#0B1930] px-6 py-10 text-white shadow-[0_20px_50px_rgba(11,25,48,0.18)] sm:px-10">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#12C7B0]">{t('À propos')}</p>
        <h1 className="mt-3 font-heading text-3xl font-extrabold tracking-tight sm:text-5xl">JuriPredict AI</h1>
        <p className="mt-5 max-w-3xl text-base leading-8 text-slate-200 sm:text-lg">
          {t('JuriPredict AI est un prototype LegalTech qui vise à rendre le droit plus accessible. Spécialisé d’abord dans le droit haïtien, il s’ouvre aux Haïtiens de la diaspora : comprendre ses droits et ses obligations dans son pays de résidence, et trouver les textes et organismes compétents.')}
        </p>
      </header>

      <section aria-labelledby="mission-heading" className="space-y-4 rounded-[1.75rem] border border-[#dfe7f2] bg-white p-6 shadow-sm sm:p-8">
        <h2 id="mission-heading" className="font-heading text-xl font-bold text-[#0B1930] sm:text-2xl">{t('Mission et vision')}</h2>
        <p className="leading-8 text-slate-600">
          {t('L’utilisateur décrit une question en langage naturel ; la plateforme recherche les textes pertinents et présente une analyse explicable, accompagnée de références vérifiables. Elle s’appuie sur une approche de génération augmentée par la recherche (RAG) : les documents juridiques sont retrouvés avant la rédaction de la réponse.')}
        </p>
        <p className="leading-8 text-slate-600">
          {t('JuriPredict est un outil d’information et d’aide à la recherche. Il ne remplace ni un avocat, ni un juge, ni une juridiction.')}
        </p>
      </section>

      <section aria-labelledby="principles-heading">
        <h2 id="principles-heading" className="font-heading text-xl font-bold text-[#0B1930] sm:text-2xl">{t('Nos principes')}</h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-3">
          {principles.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-[1.5rem] border border-[#dfe7f2] bg-white p-6 shadow-[0_10px_24px_rgba(17,24,39,0.04)] transition duration-200 hover:-translate-y-1 hover:border-[#12C7B0]/40 hover:shadow-[0_18px_36px_rgba(17,24,39,0.08)]">
              <span className="grid size-11 place-items-center rounded-xl bg-[#12C7B0]/10 text-[#12C7B0] ring-1 ring-inset ring-[#12C7B0]/20">
                <Icon size={20} aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-semibold text-[#0B1930]">{t(title)}</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">{t(text)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="team-heading" className="rounded-[1.75rem] border border-[#dfe7f2] bg-white p-6 shadow-sm sm:p-8">
        <h2 id="team-heading" className="font-heading text-xl font-bold text-[#0B1930] sm:text-2xl">{t('Équipe ByteForce')}</h2>
        <ul className="mt-5 divide-y divide-[#e8eef7] rounded-2xl border border-[#e8eef7] bg-[#F4F7FB]">
          {team.map(({ name, role }) => (
            <li key={name} className="flex flex-col gap-0.5 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="font-medium text-[#0B1930]">{name}</span>
              <span className="text-sm text-slate-500">{t(role)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm leading-6 text-slate-500">{t('Projet de hackathon — prototype en cours de développement.')}</p>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link to="/assistant" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#12C7B0] px-5 py-3.5 font-semibold text-[#0B1930] shadow-[0_14px_30px_rgba(18,199,176,0.25)] transition hover:-translate-y-0.5 hover:bg-[#22d7c2]">
          {t('Ouvrir l’assistant')} <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link to="/ressources" className="inline-flex items-center justify-center rounded-xl border border-[#d7e1ee] bg-white px-5 py-3.5 font-semibold text-[#0B1930] transition hover:border-[#2457E6]/40 hover:bg-[#f8fbff] hover:text-[#2457E6]">
          {t('Consulter les ressources')}
        </Link>
      </div>
    </article>
  )
}
