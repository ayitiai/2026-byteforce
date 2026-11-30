import { Suspense, useEffect, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import LogoMark from './LogoMark.jsx'
import SiteFooter from './SiteFooter.jsx'
import { useSession } from '../../stores/session.store.js'
import { useT } from '../../lib/i18n.js'

/** Public pages: header, content and footer in normal document flow (the window scrolls). */
export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname, hash } = useLocation()
  const signedIn = useSession((state) => Boolean(state.user))
  const t = useT()
  const links = [
    { to: '/', label: t('Accueil') },
    { to: '/assistant', label: t('Assistant IA') },
    { to: '/base-juridique', label: t('Base juridique') },
    { to: '/ressources', label: t('Ressources') },
  ]
  const navLinks = [...links, signedIn ? { to: '/assistant', label: t('Mon espace') } : { to: '/connexion', label: t('Connexion') }].map(({ to, label }) => ({ to, label: t(label) }))

  // Route changes start at the top (or at the #anchor) like a classic page load.
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView()
    } else {
      window.scrollTo(0, 0)
    }
  }, [pathname, hash])

  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-[#0B1930] text-slate-200">
      <a
        href="#contenu"
        className="sr-only z-50 rounded-md bg-white px-4 py-2 text-[#0B1930] focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        {t('Aller au contenu')}
      </a>
      <header className="sticky top-0 z-40 border-b border-white/8 bg-[#0B1930]/95 text-white backdrop-blur supports-[backdrop-filter]:bg-[#0B1930]/90">
        <nav
          aria-label={t('Navigation principale')}
          className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3.5 sm:px-6 lg:px-8"
        >
          <NavLink
            to="/"
            end
            onClick={() => setMenuOpen(false)}
            className="flex shrink-0 items-center gap-3 rounded-xl px-1 py-1 transition hover:opacity-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#12C7B0]"
          >
            <LogoMark className="size-10" />
            <img
              src="/logo-text.svg"
              alt="JuriPredict AI"
              width="220"
              height="40"
              className="h-6 w-auto max-w-36 object-contain brightness-0 invert sm:max-w-44"
            />
          </NavLink>

          <button
            type="button"
            className="rounded-xl p-2.5 text-white transition hover:bg-white/10 md:hidden"
            aria-expanded={menuOpen}
            aria-controls="navigation-links"
            aria-label={menuOpen ? t('Fermer le menu') : t('Ouvrir le menu')}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <div
            id="navigation-links"
            className={`${menuOpen ? 'flex' : 'hidden'} w-full flex-col gap-1 rounded-2xl border border-white/10 bg-[#122541]/95 p-2 shadow-xl md:flex md:w-auto md:flex-row md:items-center md:gap-1 md:border-0 md:bg-transparent md:p-0 md:shadow-none`}
          >
            {navLinks.map(({ to, label }) => (
              <NavLink
                key={to + label}
                to={to}
                end={to === '/'}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `relative rounded-xl px-3.5 py-2.5 text-sm font-medium transition duration-200 ${
                    isActive
                      ? 'bg-white/8 text-[#12C7B0] md:bg-transparent md:after:absolute md:after:-bottom-2 md:after:left-3.5 md:after:right-3.5 md:after:h-0.5 md:after:rounded-full md:after:bg-[#12C7B0]'
                      : 'text-slate-200 hover:bg-white/8 hover:text-white'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
            <NavLink
              to="/assistant"
              onClick={() => setMenuOpen(false)}
              className="mt-1 inline-flex items-center justify-center rounded-xl bg-[#12C7B0] px-4 py-2.5 text-sm font-semibold text-[#0B1930] shadow-[0_12px_30px_rgba(18,199,176,0.24)] transition hover:bg-[#22d7c2] md:hidden"
            >
              {t('Commencer une analyse')}
            </NavLink>
          </div>

          <div className="hidden md:flex md:items-center md:justify-end">
            <NavLink
              to="/assistant"
              className="inline-flex items-center justify-center rounded-xl bg-[#12C7B0] px-5 py-2.5 text-sm font-semibold text-[#0B1930] shadow-[0_12px_30px_rgba(18,199,176,0.28)] transition hover:-translate-y-0.5 hover:bg-[#22d7c2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#12C7B0]"
            >
              {t('Commencer une analyse')}
            </NavLink>
          </div>
        </nav>
      </header>

      <main
        id="contenu"
        className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 text-slate-200 sm:px-6 sm:py-10 lg:px-8"
      >
        <Suspense fallback={<p className="py-20 text-center text-sm text-slate-500" role="status">{t('Chargement…')}</p>}>
          <Outlet />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  )
}
