import { ArrowUpRight, Scale, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { COUNTRY_BY_CODE } from '../../data/resourceTaxonomy.js'
import { useT } from '../../lib/i18n.js'
import LogoMark from './LogoMark.jsx'
import SocialLinks from './SocialLinks.jsx'

const currentYear = new Date().getFullYear()

// Only existing routes are links; pages that do not exist yet are listed as
// "bientôt" without a link so navigation never leads to an error.
const COLUMNS = [
  {
    title: 'Plateforme',
    links: [
      { to: '/', label: 'Accueil' },
      { to: '/assistant', label: 'Assistant juridique IA' },
      { to: '/ressources', label: 'Ressources' },
      { to: '/base-juridique', label: 'Base juridique' },
      { to: '/a-propos', label: 'À propos' },
    ],
  },
  {
    title: 'Ressources juridiques',
    links: [
      { to: '/ressources?pays=HT', label: 'Droit haïtien' },
      { to: '/ressources?pays=INT', label: 'Droit international' },
      { to: '/ressources?groupe=diaspora', label: 'Droits de la diaspora' },
      { to: '/ressources?type=guide', label: 'Guides juridiques' },
      { to: '/ressources?type=law', label: 'Textes officiels' },
    ],
  },
  {
    title: 'Pays et juridictions',
    links: [
      ...['HT', 'FR', 'US', 'CA'].map((code) => ({
        to: `/ressources?pays=${code}`,
        label: COUNTRY_BY_CODE[code].label,
      })),
      { to: '/ressources#pays', label: 'Toutes les juridictions' },
    ],
  },
  {
    title: 'Informations',
    social: true,
    links: [
      { to: '/support', label: 'Contact et support' },
      { label: 'Politique de confidentialité', soon: true },
      { label: 'Conditions d’utilisation', soon: true },
      { to: '/avertissement-juridique', label: 'Avertissement juridique' },
    ],
  },
]

function FooterLink({ to, label, soon }) {
  const t = useT()
  if (soon) {
    return (
      <span className="text-sm text-slate-400">
        {t(label)}{' '}
        <span className="ml-1 inline-block whitespace-nowrap rounded-full bg-white/10 px-2 py-0.5 align-middle text-[0.6875rem] font-medium text-slate-300 ring-1 ring-inset ring-white/10">{t('bientôt')}</span>
      </span>
    )
  }
  return (
    <Link
      to={to}
      // Links that only change the query (e.g. /ressources?pays=CA while already on
      // /ressources) keep the scroll position otherwise; anchors scroll themselves.
      onClick={() => !to.includes('#') && window.scrollTo(0, 0)}
      className="rounded text-sm text-slate-300 transition hover:text-info"
    >
      {t(label)}
    </Link>
  )
}

export default function SiteFooter() {
  const t = useT()
  return (
    <footer className="border-t border-white/8 bg-navy-deep text-slate-200">
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 sm:py-14 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[1.5fr_repeat(4,minmax(0,1fr))] lg:gap-8">
          <div className="col-span-2 lg:col-span-1 lg:pr-4">
            <Link to="/" className="inline-flex items-center gap-3 rounded-xl" aria-label={t('JuriPredict AI — accueil')}>
              <LogoMark className="size-10 bg-navy-2" />
              <img src="/logo-text.svg" alt="" className="h-6 w-auto brightness-0 invert" />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">
              {t('JuriPredict AI rend le droit plus accessible, en Haïti et dans la diaspora : comprendre ses droits, trouver les textes officiels et les organismes compétents, là où l’on vit.')}
            </p>
            <p className="mt-4 flex flex-wrap gap-2 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-info/10 px-3 py-1.5 text-info ring-1 ring-inset ring-info/25">
                <Scale size={14} aria-hidden="true" /> LegalTech
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1.5 text-[#a9c1ff] ring-1 ring-inset ring-brand/25">
                <ShieldCheck size={14} aria-hidden="true" /> {t('Assistance juridique intelligente')}
              </span>
            </p>
            <Link
              to="/a-propos#byteforce"
              className="mt-6 inline-flex items-center gap-3 rounded-xl border border-white/10 py-2 pl-2 pr-4 transition hover:border-info/40 hover:bg-white/5"
            >
              <img src="/brand/byteforce-mark.webp" alt="" width="256" height="178" loading="lazy" className="h-8 w-auto" />
              <span className="text-xs leading-4 text-slate-400">
                {t('Un projet de l’équipe')}
                <span className="block text-sm font-semibold text-white">ByteForce</span>
              </span>
            </Link>
          </div>

          {COLUMNS.map(({ title, links, social }) => (
            <nav key={title} aria-label={t(title)}>
              <h2 className="text-sm font-semibold text-white">{t(title)}</h2>
              <ul className="mt-4 space-y-3">
                {links.map((link) => (
                  <li key={link.label}><FooterLink {...link} /></li>
                ))}
              </ul>
              {social && (
                <>
                  <h3 className="mt-6 text-sm font-semibold text-white">{t('Suivez-nous')}</h3>
                  <SocialLinks className="mt-3" />
                </>
              )}
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/10 pt-6 text-xs leading-5 text-slate-400 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <p>© {currentYear} JuriPredict AI. {t('Tous droits réservés.')}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-x-5 gap-y-2 md:justify-end">
            <Link to="/avertissement-juridique" className="font-medium text-slate-300 hover:text-info">{t('Avertissement juridique')}</Link>
            <Link to="/ressources" className="inline-flex items-center gap-1 font-medium text-slate-300 hover:text-info">
              {t('Sources officielles')} <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <p className="mt-4 text-xs leading-5 text-slate-400">
          {t('Outil d’information : JuriPredict ne remplace pas l’avis d’un professionnel du droit.')}
        </p>
      </div>
    </footer>
  )
}
