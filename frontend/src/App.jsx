import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/layout/Layout.jsx'
import ShellPage from './components/shell/ShellPage.jsx'
import HomePage from './pages/HomePage.jsx'
import PageLoader from './components/ui/PageLoader.jsx'
import RouteErrorBoundary from './components/ui/RouteErrorBoundary.jsx'
import { claimLocalDataFor } from './lib/localData.js'
import { watchSession } from './services/auth.js'
import { useSession } from './stores/session.store.js'
import { usePreferences } from './stores/preferences.store.js'

// The landing page is eager; everything else is split per route.
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'))
const AppShell = lazy(() => import('./components/shell/AppShell.jsx'))
const AboutPage = lazy(() => import('./pages/AboutPage.jsx'))
const ArticlePage = lazy(() => import('./pages/ArticlePage.jsx'))
const AuthCallbackPage = lazy(() => import('./pages/AuthCallbackPage.jsx'))
const AuthPage = lazy(() => import('./pages/AuthPage.jsx'))
const ChatPage = lazy(() => import('./pages/ChatPage.jsx'))
const LegalNoticePage = lazy(() => import('./pages/LegalNoticePage.jsx'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'))
const LibraryPage = lazy(() => import('./pages/LibraryPage.jsx'))
const LegalDocumentPage = lazy(() => import('./pages/LegalDocumentPage.jsx'))
const RessourcesPage = lazy(() => import('./pages/RessourcesPage.jsx'))
const ResultPage = lazy(() => import('./pages/ResultPage.jsx'))
const SearchPage = lazy(() => import('./pages/SearchPage.jsx'))
const SupportPage = lazy(() => import('./pages/SupportPage.jsx'))
const SkillsPage = lazy(() => import('./pages/SkillsPage.jsx'))

export default function App() {
  const interfaceLanguage = usePreferences((state) => state.interfaceLanguage ?? 'fr')
  const { pathname } = useLocation()

  // Keeps the signed-in user in sync (no-op while Supabase Auth is not configured).
  // Data left on this device by another account is erased before the new user sees it.
  useEffect(() => watchSession((user) => {
    if (user) claimLocalDataFor(user.id)
    useSession.getState().setUser(user)
  }), [])
  useEffect(() => {
    document.documentElement.lang = interfaceLanguage === 'ht' ? 'ht' : 'fr'
  }, [interfaceLanguage])

  return (
    // Last line of defence: layouts have their own boundaries, this one catches a
    // layout or standalone page (sign-in, Control Center) that fails to load.
    <RouteErrorBoundary resetKey={pathname} surface="light" className="min-h-dvh bg-mist">
      <Suspense fallback={<PageLoader fullScreen className="bg-mist text-navy" />}>
        <Routes>
          <Route path="/connexion" element={<AuthPage />} />
          <Route path="/inscription" element={<AuthPage mode="register" />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/admin/*" element={<AdminApp />} />
          <Route element={<AppShell />}>
            <Route path="/assistant" element={<ChatPage />} />
            <Route path="/assistant/c/:conversationId" element={<ChatPage />} />
            <Route path="/bibliotheque" element={<ShellPage title="Bibliothèque"><LibraryPage /></ShellPage>} />
            <Route path="/skills" element={<ShellPage title="Skills"><SkillsPage /></ShellPage>} />
            <Route path="/skills/:skillId" element={<ShellPage title="Skills"><SkillsPage /></ShellPage>} />
            <Route path="/base-juridique" element={<ShellPage title="Base juridique"><SearchPage /></ShellPage>} />
            <Route path="/base-juridique/:id" element={<ShellPage title="Base juridique"><ArticlePage /></ShellPage>} />
            {/*
              Legacy route kept intentionally. The "analyse de situation" flow has no
              entry point in the current UI and AnalysisContext is only filled from
              this page, so it always renders "Aucune analyse en cours". Removing it
              requires a product decision (see docs/REMEDIATION.md).
            */}
            <Route path="/resultat" element={<ShellPage title="Analyse de situation" legacy><ResultPage /></ShellPage>} />
          </Route>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            {/* Public content pages: normal document scroll and site footer. */}
            <Route path="/ressources" element={<RessourcesPage />} />
            <Route path="/ressources/document/:documentId" element={<LegalDocumentPage />} />
            <Route path="/a-propos" element={<AboutPage />} />
            <Route path="/avertissement-juridique" element={<LegalNoticePage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/contact" element={<Navigate to="/support" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </RouteErrorBoundary>
  )
}
