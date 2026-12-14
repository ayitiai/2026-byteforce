import { ArrowUpRight, Scale, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { COUNTRY_BY_CODE } from '../../data/resourceTaxonomy.js'
import { useT } from '../../lib/i18n.js'
import LogoMark from './LogoMark.jsx'
import SocialLinks from './SocialLinks.jsx'

const currentYear = new Date().getFullYear()

// Only existing routes are listed: no placeholder for pages that do not exist yet.
const COLUMNS = [
  {
    title: 'Plateforme',
    links: [
      { to: '/', label: 'Accueil' },
      { to: '/assistant', label: 'Assistant juridique' },
      { to: '/base-juridique', label: 'Recherche juridique' },
      { to: '/ressources', label: 'Textes et ressources' },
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
      { to: '/ressources?vue=annuaire', label: 'Toutes les juridictions' },
    ],
  },
  {
    title: 'Informations',
    social: true,
    links: [
      { to: '/support', label: 'Contact et support' },
      { to: '/avertissement-juridique', label: 'Avertissement juridique' },
      { to: '/methodologie', label: 'Méthodologie et limites' },
    ],
  },
]

function FooterLink({ to, label }) {
  const t = useT()
  return (
    <Link
      to={to}
      // Links that only change the query (e.g. /ressources?pays=CA while already on
      // /ressources) keep the scroll position otherwise; anchors scroll themselves.
      onClick={() => !to.includes('#') && window.scrollTo(0, 0)}
      className="rounded text-sm text-fg-muted transition hover:text-link"
    >
      {t(label)}
    </Link>
  )
}

export default function SiteFooter() {
  const t = useT()
  return (
    <footer data-theme="dark" className="border-t border-line bg-sidebar text-fg">
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 sm:py-14 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[1.5fr_repeat(4,minmax(0,1fr))] lg:gap-8">
          <div className="col-span-2 lg:col-span-1 lg:pr-4">
            <Link to="/" className="inline-flex items-center gap-3 rounded-xl" aria-label={t('JuriPredict AI — accueil')}>
              <LogoMark className="size-10" />
              <img src="/logo-text.svg" alt="" className="h-6 w-auto brightness-0 invert" />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-6 text-fg-muted">
              {t('JuriPredict AI facilite l’accès au droit haïtien : rechercher les textes de loi, retrouver les références utiles et mieux comprendre ses droits, en Haïti et dans la diaspora.')}
            </p>
            <p className="mt-4 flex flex-wrap gap-2 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-link ring-1 ring-inset ring-primary/20">
                <Scale size={14} aria-hidden="true" /> LegalTech
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-link ring-1 ring-inset ring-primary/20">
                <ShieldCheck size={14} aria-hidden="true" /> {t('Information juridique')}
              </span>
            </p>
            <Link
              to="/a-propos#byteforce"
              className="mt-6 inline-flex items-center gap-3 rounded-xl border border-line py-2 pl-2 pr-4 transition hover:border-primary/40 hover:bg-hover"
            >
              <img src="/brand/byteforce-mark.webp" alt="" width="256" height="178" loading="lazy" className="h-8 w-auto" />
              <span className="text-xs leading-4 text-fg-muted">
                {t('Une solution conçue par')}
                <span className="block text-sm font-semibold text-fg">ByteForce</span>
              </span>
            </Link>
          </div>

          {COLUMNS.map(({ title, links, social }) => (
            <nav key={title} aria-label={t(title)}>
              <h2 className="text-sm font-semibold text-fg">{t(title)}</h2>
              <ul className="mt-4 space-y-3">
                {links.map((link) => (
                  <li key={link.label}><FooterLink {...link} /></li>
                ))}
              </ul>
              {social && (
                <>
                  <h3 className="mt-6 text-sm font-semibold text-fg">{t('Suivez-nous')}</h3>
                  <SocialLinks className="mt-3" />
                </>
              )}
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-line pt-6 text-xs leading-5 text-fg-muted md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <p>© {currentYear} JuriPredict AI. {t('Tous droits réservés.')}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-x-5 gap-y-2 md:justify-end">
            <Link to="/avertissement-juridique" className="tap font-medium text-fg-muted hover:text-link">{t('Avertissement juridique')}</Link>
            <Link to="/ressources" className="tap gap-1 font-medium text-fg-muted hover:text-link">
              {t('Sources officielles')} <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <p className="mt-4 text-xs leading-5 text-fg-muted">
          {t('Outil d’information : JuriPredict ne remplace pas l’avis d’un professionnel du droit.')}
        </p>
      </div>
    </footer>
  )
}
