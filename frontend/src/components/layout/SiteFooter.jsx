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
      { to: '/assistant', label: 'Assistant juridique' },
      { to: '/base-juridique', label: 'Recherche juridique' },
      { to: '/ressources', label: 'Textes et ressources' },
    ],
  },
  {
    title: 'Ressources juridiques',
    links: [
      { to: '/ressources?pays=HT', label: 'Droit haïtien' },
      ...['FR', 'US', 'CA'].map((code) => ({ to: `/ressources?pays=${code}`, label: COUNTRY_BY_CODE[code].label })),
      { to: '/ressources?groupe=diaspora', label: 'Droits de la diaspora' },
      { to: '/ressources?vue=annuaire', label: 'Toutes les juridictions' },
    ],
  },
  {
    title: 'Informations',
    social: true,
    links: [
      { to: '/a-propos', label: 'À propos' },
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
      className="tap rounded text-sm text-fg-muted transition hover:text-link"
    >
      {t(label)}
    </Link>
  )
}

export default function SiteFooter() {
  const t = useT()
  return (
    <footer className="border-t border-line bg-canvas text-fg">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-[1.6fr_repeat(3,minmax(0,1fr))]">
          <div className="col-span-2 lg:col-span-1 lg:pr-8">
            <Link to="/" className="tap gap-2.5 rounded-lg" aria-label={t('JuriPredict AI — accueil')}>
              <LogoMark className="size-8" />
              <img src="/logo-text.svg" alt="" className="jp-wordmark h-5 w-auto" />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-fg-muted">{t('Le droit haïtien, plus accessible et mieux documenté.')}</p>
          </div>

          {COLUMNS.map(({ title, links, social }) => (
            <nav key={title} aria-label={t(title)}>
              <h2 className="text-sm font-medium text-fg">{t(title)}</h2>
              <ul className="mt-3 space-y-1.5 pointer-coarse:space-y-0">
                {links.map((link) => (
                  <li key={link.label}><FooterLink {...link} /></li>
                ))}
              </ul>
              {social && <SocialLinks className="mt-4" />}
            </nav>
          ))}
        </div>

        <div className="mt-16 flex flex-col gap-4 border-t border-line pt-6 text-sm leading-6 text-fg-muted md:flex-row md:items-center md:justify-between">
          <p className="max-w-xl">
            {t('Outil d’information : JuriPredict ne remplace pas l’avis d’un professionnel du droit.')}
            <br />© {currentYear} JuriPredict AI. {t('Tous droits réservés.')}
          </p>
          <Link to="/a-propos#byteforce" className="tap shrink-0 gap-1 hover:text-link">
            {t('Une solution conçue par')} <span className="font-medium text-fg">ByteForce</span>
          </Link>
        </div>
      </div>
    </footer>
  )
}
