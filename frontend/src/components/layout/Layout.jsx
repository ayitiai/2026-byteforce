import { Suspense, useEffect, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import LogoMark from './LogoMark.jsx'
import SiteFooter from './SiteFooter.jsx'
import AppStatusBanner from '../pwa/AppStatusBanner.jsx'
import PageLoader from '../ui/PageLoader.jsx'
import RouteErrorBoundary from '../ui/RouteErrorBoundary.jsx'
import { useSession } from '../../stores/session.store.js'
import { useT } from '../../lib/i18n.js'

/** Public pages: header, content and footer in normal document flow (the window scrolls). */
export default function Layout() {
  const { pathname, hash } = useLocation()
  // The mobile menu belongs to the page it was opened on: any navigation (back
  // button included) closes it without an extra effect.
  const [menuPath, setMenuPath] = useState(null)
  const menuOpen = menuPath === pathname
  const setMenuOpen = (open) => setMenuPath(open ? pathname : null)
  const signedIn = useSession((state) => Boolean(state.user))
  const t = useT()
  // « Assistant IA » already leads to the signed-in space: no second link to it.
  const navLinks = [
    { to: '/', label: t('Accueil') },
    { to: '/assistant', label: t('Assistant IA') },
    { to: '/base-juridique', label: t('Base juridique') },
    { to: '/ressources', label: t('Ressources') },
    ...(signedIn ? [] : [{ to: '/connexion', label: t('Connexion') }]),
  ]

  // Escape closes the mobile menu and returns focus to its toggle.
  useEffect(() => {
    if (!menuOpen) return undefined
    function handleKeyDown(event) {
      if (event.key !== 'Escape') return
      setMenuPath(null)
      document.querySelector('[aria-controls="navigation-links"]')?.focus()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [menuOpen])

  // Route changes start at the top (or at the #anchor) like a classic page load.
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView()
    } else {
      window.scrollTo(0, 0)
    }
  }, [pathname, hash])

  return (
    <div className="jp-on-dark flex min-h-dvh flex-col overflow-x-hidden bg-navy text-slate-200">
      <a
        href="#contenu"
        className="sr-only z-50 rounded-md bg-white px-4 py-2 text-navy focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        {t('Aller au contenu')}
      </a>
      <AppStatusBanner surface="dark" />
      <header className="sticky top-0 z-40 border-b border-white/8 bg-navy/95 text-white backdrop-blur supports-[backdrop-filter]:bg-navy/90">
        <nav
          aria-label={t('Navigation principale')}
          className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3.5 sm:px-6 lg:px-8"
        >
          <NavLink
            to="/"
            end
            onClick={() => setMenuOpen(false)}
            className="flex shrink-0 items-center gap-3 rounded-xl px-1 py-1 transition hover:opacity-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-info"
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
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <div
            id="navigation-links"
            className={`${menuOpen ? 'flex' : 'hidden'} w-full flex-col gap-1 rounded-2xl border border-white/10 bg-navy-2/95 p-2 shadow-xl md:flex md:w-auto md:flex-row md:items-center md:gap-1 md:border-0 md:bg-transparent md:p-0 md:shadow-none`}
          >
            {navLinks.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `relative rounded-xl px-3.5 py-2.5 text-sm font-medium transition duration-200 ${
                    isActive
                      ? 'bg-white/8 text-info md:bg-transparent md:after:absolute md:after:-bottom-2 md:after:left-3.5 md:after:right-3.5 md:after:h-0.5 md:after:rounded-full md:after:bg-info'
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
              className="mt-1 inline-flex items-center justify-center rounded-xl bg-info px-4 py-2.5 text-sm font-semibold text-navy shadow-[0_12px_30px_rgba(18,199,176,0.24)] transition hover:bg-info-hover md:hidden"
            >
              {t('Poser une question')}
            </NavLink>
          </div>

          <div className="hidden md:flex md:items-center md:justify-end">
            <NavLink
              to="/assistant"
              className="inline-flex items-center justify-center rounded-xl bg-info px-5 py-2.5 text-sm font-semibold text-navy shadow-[0_12px_30px_rgba(18,199,176,0.28)] transition hover:-translate-y-0.5 hover:bg-info-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-info"
            >
              {t('Poser une question')}
            </NavLink>
          </div>
        </nav>
      </header>

      <main
        id="contenu"
        className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 text-slate-200 sm:px-6 sm:py-10 lg:px-8"
      >
        <RouteErrorBoundary resetKey={pathname} surface="dark">
          {/* The loader fills the viewport so the footer is not painted first and
              then pushed down when the page arrives (CLS 0.58 on /ressources before). */}
          <Suspense fallback={<PageLoader className="min-h-dvh text-slate-300" />}>
            <Outlet />
          </Suspense>
        </RouteErrorBoundary>
      </main>

      <SiteFooter />
    </div>
  )
}
