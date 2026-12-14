import { lazy, Suspense, useEffect, useLayoutEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/layout/Layout.jsx'
import ShellPage from './components/shell/ShellPage.jsx'
import HomePage from './pages/HomePage.jsx'
import PageLoader from './components/ui/PageLoader.jsx'
import RouteErrorBoundary from './components/ui/RouteErrorBoundary.jsx'
import { useResolvedTheme } from './hooks/useTheme.js'
import { usePwa } from './lib/pwa.js'
import { AboutPage, LegalArticlePage, LegalDocumentPage, LegalNoticePage, MethodologyPage, NotFoundPage, RessourcesPage, SupportPage } from './lib/publicPages.js'
import { useSeoMeta } from './seo/useSeoMeta.js'
import { claimLocalDataFor } from './lib/localData.js'
import { hasStoredSession, watchSession } from './services/auth.js'
import { useSession } from './stores/session.store.js'
import { usePreferences } from './stores/preferences.store.js'

// The landing page is eager; everything else is split per route.
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'))
const loadAppShell = () => import('./components/shell/AppShell.jsx')
const loadChatPage = () => import('./pages/ChatPage.jsx')
const AppShell = lazy(loadAppShell)
const AppPage = lazy(() => import('./components/shell/AppPage.jsx'))
const ArticlePage = lazy(() => import('./pages/ArticlePage.jsx'))
const AuthCallbackPage = lazy(() => import('./pages/AuthCallbackPage.jsx'))
const AuthPage = lazy(() => import('./pages/AuthPage.jsx'))
const ChatPage = lazy(loadChatPage)
const LibraryPage = lazy(() => import('./pages/LibraryPage.jsx'))
const SearchPage = lazy(() => import('./pages/SearchPage.jsx'))
const SkillsPage = lazy(() => import('./pages/SkillsPage.jsx'))

// Public content pages: document scroll and site footer in a browser.
const PUBLIC_PAGES = (
  <>
    <Route path="/ressources" element={<RessourcesPage />} />
    <Route path="/ressources/document/:documentId" element={<LegalDocumentPage />} />
    <Route path="/ressources/textes/:textSlug/articles/:articleNumber" element={<LegalArticlePage />} />
    <Route path="/a-propos" element={<AboutPage />} />
    <Route path="/methodologie" element={<MethodologyPage />} />
    <Route path="/avertissement-juridique" element={<LegalNoticePage />} />
    <Route path="/support" element={<SupportPage />} />
    <Route path="/contact" element={<Navigate to="/support" replace />} />
    <Route path="*" element={<NotFoundPage />} />
  </>
)

// The most visited entry pages download while React starts, not after. A failure
// here is silent: the route asks again and shows its own error.
function preloadEntryRoute(pathname) {
  const loads = pathname.startsWith('/assistant') ? [loadAppShell, loadChatPage] : pathname === '/ressources' ? [RessourcesPage.preload] : []
  loads.forEach((load) => load().catch(() => {}))
}
preloadEntryRoute(window.location.pathname)

// How long a visitor without a session lets the page load before the sign-in
// library does (it then checks the session as usual).
const GUEST_SESSION_DELAY = 1500

export default function App() {
  const interfaceLanguage = usePreferences((state) => state.interfaceLanguage ?? 'fr')
  const { pathname } = useLocation()
  const theme = useResolvedTheme()
  const standalone = usePwa((state) => state.standalone)

  // Before paint: public pages, sign-in and the assistant share the same theme.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    // The phone's status bar takes the color of the page under it.
    const canvas = getComputedStyle(document.documentElement).getPropertyValue('--jp-canvas').trim()
    if (canvas) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', canvas)
  }, [theme])

  // Keeps the signed-in user in sync (no-op while Supabase Auth is not configured).
  // Data left on this device by another account is erased before the new user sees it.
  useEffect(() => {
    let stop
    const watch = () => {
      stop = watchSession((user) => {
        if (user) claimLocalDataFor(user.id)
        useSession.getState().setUser(user)
      })
    }
    // A guest's first page comes before the sign-in library. Anyone with a session,
    // or on a sign-in page, is checked at once.
    const wait = !hasStoredSession() && !/^\/(?:auth|admin|connexion|inscription|mot-de-passe|nouveau-mot)/.test(window.location.pathname)
    const timer = wait ? setTimeout(watch, GUEST_SESSION_DELAY) : null
    if (!wait) watch()
    return () => {
      clearTimeout(timer)
      stop?.()
    }
  }, [])
  useEffect(() => {
    document.documentElement.lang = interfaceLanguage === 'ht' ? 'ht' : 'fr-HT'
  }, [interfaceLanguage])
  // Title, description and canonical URL of public pages follow navigation.
  useSeoMeta(pathname, interfaceLanguage)

  return (
    // Last line of defence: layouts have their own boundaries, this one catches a
    // layout or standalone page (sign-in, Control Center) that fails to load.
    <RouteErrorBoundary resetKey={pathname} className="min-h-dvh bg-canvas">
      <Suspense fallback={<PageLoader fullScreen className="bg-canvas text-fg" />}>
        <Routes>
          <Route path="/connexion" element={<AuthPage />} />
          <Route path="/inscription" element={<AuthPage mode="register" />} />
          <Route path="/mot-de-passe-oublie" element={<AuthPage mode="forgot" />} />
          <Route path="/nouveau-mot-de-passe" element={<AuthPage mode="new-password" />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/admin/*" element={<AdminApp />} />
          <Route element={<AppShell />}>
            <Route path="/assistant" element={<ChatPage />} />
            <Route path="/assistant/c/:conversationId" element={<ChatPage />} />
            <Route path="/bibliotheque" element={<ShellPage title="Mes enregistrements"><LibraryPage /></ShellPage>} />
            <Route path="/skills" element={<ShellPage title="Guides"><SkillsPage /></ShellPage>} />
            <Route path="/skills/:skillId" element={<ShellPage title="Guides"><SkillsPage /></ShellPage>} />
            <Route path="/base-juridique" element={<ShellPage title="Recherche juridique"><SearchPage /></ShellPage>} />
            <Route path="/base-juridique/:id" element={<ShellPage title="Recherche juridique"><ArticlePage /></ShellPage>} />
            {/* The old « analyse de situation » page had no entry point and was always empty. */}
            <Route path="/resultat" element={<Navigate to="/assistant" replace />} />
            {/* Installed app: the same public pages, inside the app's own navigation. */}
            {standalone && <Route path="/" element={<Navigate to="/assistant" replace />} />}
            {standalone && <Route element={<AppPage />}>{PUBLIC_PAGES}</Route>}
          </Route>
          {!standalone && (
            <Route element={<Layout />}>
              <Route path="/" element={<HomePage />} />
              {PUBLIC_PAGES}
            </Route>
          )}
        </Routes>
      </Suspense>
    </RouteErrorBoundary>
  )
}
