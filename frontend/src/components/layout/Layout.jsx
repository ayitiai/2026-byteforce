import { Suspense, useEffect, useRef, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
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
  const { pathname, hash, key } = useLocation()
  // The mobile menu belongs to the page it was opened on: any navigation (back
  // button included) closes it without an extra effect.
  const [menuPath, setMenuPath] = useState(null)
  const menuOpen = menuPath === pathname
  const setMenuOpen = (open) => setMenuPath(open ? pathname : null)
  const signedIn = useSession((state) => Boolean(state.user))
  const t = useT()
  useBackToClose(menuOpen, () => setMenuPath(null))
  // The logo leads home and the button to the assistant: no second link to either.
  const navLinks = [
    { to: '/#fonctionnalites', label: t('Fonctionnalités') },
    { to: '/base-juridique', label: t('Recherche') },
    { to: '/ressources', label: t('Ressources') },
    { to: '/a-propos', label: t('À propos') },
  ]
  // The home page has its own blue button: the header's one steps back there.
  const enterClass = `btn whitespace-nowrap ${pathname === '/' ? 'btn-secondary' : 'btn-primary'}`
  const navClass = ({ isActive }) =>
    `flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 lg:px-2 xl:px-3 text-[0.9375rem] transition-colors hover:text-link ${isActive ? 'text-link' : 'text-fg'}`

  // Escape closes the mobile menu and returns focus to its toggle.
  useEffect(() => {
    if (!menuOpen) return undefined
    function handleKeyDown(event) {
      if (event.key !== 'Escape') return
      setMenuPath(null)
      document.querySelector('[aria-controls="navigation-links"]')?.focus()
    }
    // A touch outside closes it too.
    function handlePointerDown(event) {
      if (!event.target.closest('header')) setMenuPath(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [menuOpen])

  // Route changes start at the top (or at the #anchor) like a classic page load.
  // An anchor of the page already open is reached smoothly, as often as it is
  // clicked (`key`); on a page still loading, as soon as it is there.
  const shownPath = useRef(null)
  const anchorKey = hash ? key : ''
  useEffect(() => {
    const samePage = shownPath.current === pathname
    shownPath.current = pathname
    if (!hash) {
      window.scrollTo(0, 0)
      return undefined
    }
    let frame
    let tries = 0
    function reach() {
      const target = document.getElementById(hash.slice(1))
      if (target) {
        const still = !samePage || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        target.scrollIntoView?.({ behavior: still ? 'auto' : 'smooth' })
      } else if (tries++ < 120) {
        frame = requestAnimationFrame(reach)
      }
    }
    reach()
    return () => cancelAnimationFrame(frame)
  }, [pathname, hash, anchorKey])

  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-canvas text-fg">
      <a
        href="#contenu"
        className="sr-only z-50 rounded-md bg-surface text-fg focus:not-sr-only focus:px-4 focus:py-2 focus:absolute focus:left-4 focus:top-4"
      >
        {t('Aller au contenu')}
      </a>
      <AppStatusBanner />
      <header className="pt-safe sticky top-0 z-40 border-b border-line bg-canvas">
        <nav
          aria-label={t('Navigation principale')}
          className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 px-4 py-2 sm:px-6 lg:min-h-16 lg:flex-nowrap lg:px-8"
        >
          <NavLink to="/" end onClick={() => setMenuOpen(false)} className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg lg:flex-1">
            <LogoMark className="size-8" />
            <img src="/logo-text.svg" alt="JuriPredict AI" width="220" height="40" className="jp-wordmark h-5 w-auto" />
          </NavLink>

          <button
            type="button"
            className="grid size-11 place-items-center rounded-lg text-fg transition-colors hover:bg-hover lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="navigation-links"
            aria-label={menuOpen ? t('Fermer le menu') : t('Ouvrir le menu')}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <div
            id="navigation-links"
            className={`${menuOpen ? 'flex' : 'hidden'} absolute inset-x-0 top-full max-h-[calc(100dvh-100%)] flex-col overflow-y-auto border-b border-line bg-canvas px-4 pb-5 pt-2 sm:px-6 lg:static lg:flex lg:flex-row lg:items-center lg:gap-1 lg:overflow-visible lg:border-0 lg:p-0`}
          >
            {navLinks.map(({ to, label }) =>
              // An anchor is never « the current page ».
              to.includes('#') ? (
                <Link key={to} to={to} onClick={() => setMenuOpen(false)} className={navClass({})}>{label}</Link>
              ) : (
                <NavLink key={to} to={to} onClick={() => setMenuOpen(false)} className={navClass}>{label}</NavLink>
              ),
            )}
            <div className="mt-3 flex flex-col gap-1 border-t border-line pt-3 lg:hidden">
              {!signedIn && <Link to="/connexion" onClick={() => setMenuOpen(false)} className={navClass({})}>{t('Se connecter')}</Link>}
              <Link to="/assistant" onClick={() => setMenuOpen(false)} className={enterClass}>{t('Accéder à JuriPredict AI')}</Link>
            </div>
          </div>

          <div className="hidden flex-1 items-center justify-end gap-2 lg:flex">
            {!signedIn && <Link to="/connexion" className={navClass({})}>{t('Se connecter')}</Link>}
            <Link to="/assistant" className={enterClass}>{t('Accéder à JuriPredict AI')}</Link>
          </div>
        </nav>
      </header>

      <main
        id="contenu"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 text-fg sm:px-6 sm:py-16 lg:px-8"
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
