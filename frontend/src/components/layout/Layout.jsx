import { Suspense, useEffect, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import LogoMark from './LogoMark.jsx'
import SiteFooter from './SiteFooter.jsx'
import AppStatusBanner from '../pwa/AppStatusBanner.jsx'
import PageLoader from '../ui/PageLoader.jsx'
import RouteErrorBoundary from '../ui/RouteErrorBoundary.jsx'
import { useSession } from '../../stores/session.store.js'
import { useBackToClose } from '../../hooks/useBackToClose.js'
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
  useBackToClose(menuOpen, () => setMenuPath(null))
  // The logo leads home and « Poser une question » to the assistant: no second link to either.
  const navLinks = [
    { to: '/base-juridique', label: t('Recherche juridique') },
    { to: '/ressources', label: t('Textes et ressources') },
    { to: '/a-propos', label: t('À propos') },
    ...(signedIn ? [] : [{ to: '/connexion', label: t('Se connecter') }]),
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
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-canvas text-fg">
      <a
        href="#contenu"
        className="sr-only z-50 rounded-md bg-surface px-4 py-2 text-fg focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        {t('Aller au contenu')}
      </a>
      <AppStatusBanner />
      <header className="pt-safe sticky top-0 z-40 border-b border-line bg-canvas text-fg">
        <nav
          aria-label={t('Navigation principale')}
          className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3.5 sm:px-6 lg:px-8"
        >
          <NavLink
            to="/"
            end
            onClick={() => setMenuOpen(false)}
            className="flex shrink-0 items-center gap-3 rounded-xl px-1 py-1 transition hover:opacity-95"
          >
            <LogoMark className="size-10" />
            <img
              src="/logo-text.svg"
              alt="JuriPredict AI"
              width="220"
              height="40"
              className="h-6 w-auto max-w-36 object-contain jp-wordmark sm:max-w-44"
            />
          </NavLink>

          <button
            type="button"
            className="rounded-xl p-2.5 text-fg transition hover:bg-hover lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="navigation-links"
            aria-label={menuOpen ? t('Fermer le menu') : t('Ouvrir le menu')}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <div
            id="navigation-links"
            className={`${menuOpen ? 'flex' : 'hidden'} w-full flex-col gap-1 rounded-2xl border border-line bg-surface p-2 lg:flex lg:w-auto lg:flex-row lg:items-center lg:gap-1 lg:border-0 lg:bg-transparent lg:p-0`}
          >
            {navLinks.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `relative rounded-xl px-3.5 py-2.5 text-sm font-medium transition duration-200 ${
                    isActive
                      ? 'bg-hover text-link lg:bg-transparent lg:after:absolute lg:after:-bottom-2 lg:after:left-3.5 lg:after:right-3.5 lg:after:h-0.5 lg:after:rounded-full lg:after:bg-primary'
                      : 'text-fg hover:bg-hover hover:text-fg'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
            <NavLink
              to="/assistant"
              onClick={() => setMenuOpen(false)}
              className="mt-1 inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-hover lg:hidden"
            >
              {t('Poser une question')}
            </NavLink>
          </div>

          <div className="hidden lg:flex lg:items-center lg:justify-end">
            <NavLink
              to="/assistant"
              className="inline-flex items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-hover"
            >
              {t('Poser une question')}
            </NavLink>
          </div>
        </nav>
      </header>

      <main
        id="contenu"
        className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 text-fg sm:px-6 sm:py-10 lg:px-8"
      >
        <RouteErrorBoundary resetKey={pathname}>
          {/* The loader fills the viewport so the footer is not painted first and
              then pushed down when the page arrives (CLS 0.58 on /ressources before). */}
          <Suspense fallback={<PageLoader className="min-h-dvh text-fg-muted" />}>
            <Outlet />
          </Suspense>
        </RouteErrorBoundary>
      </main>

      <SiteFooter />
    </div>
  )
}
