import { lazy, Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { purgeEphemeralConversations } from '../../hooks/useChat.js'
import { useBackToClose } from '../../hooks/useBackToClose.js'
import { useKeyboardInset } from '../../hooks/useKeyboardInset.js'
import { DESKTOP_QUERY, useMediaQuery } from '../../hooks/useMediaQuery.js'
import { useFontScale, useResolvedTheme } from '../../hooks/useTheme.js'
import { cx } from '../../lib/cx.js'
import { focusComposer } from '../../lib/platform.js'
import { useT } from '../../lib/i18n.js'
import { usePwa } from '../../lib/pwa.js'
import { usePreferences } from '../../stores/preferences.store.js'
import { useUi } from '../../stores/ui.store.js'
import VoiceConversation from '../chat/VoiceConversation.jsx'
import AppStatusBanner from '../pwa/AppStatusBanner.jsx'
import InstallDialog from '../pwa/InstallDialog.jsx'
import { OverlayRootContext } from '../ui/overlay.js'
import PageLoader from '../ui/PageLoader.jsx'
import RouteErrorBoundary from '../ui/RouteErrorBoundary.jsx'
import Toaster from '../ui/Toaster.jsx'
import ConversationDialogs from './ConversationDialogs.jsx'
import MobileNav from './MobileNav.jsx'
import SearchDialog from './SearchDialog.jsx'
import Sidebar from './Sidebar.jsx'

// Opened on demand: not part of the first load.
const SettingsDialog = lazy(() => import('../settings/SettingsDialog.jsx'))

function useGlobalShortcuts() {
  const navigate = useNavigate()

  useEffect(() => {
    function handleKeyDown(event) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      const key = event.key.toLocaleLowerCase()
      const ui = useUi.getState()
      if (key === 'k' && !event.shiftKey) {
        event.preventDefault()
        ui.setSearchOpen(!ui.searchOpen)
      } else if (key === 'o' && event.shiftKey) {
        event.preventDefault()
        ui.setSearchOpen(false)
        navigate('/assistant')
        focusComposer()
      } else if (key === 's' && event.shiftKey) {
        event.preventDefault()
        if (window.matchMedia(DESKTOP_QUERY).matches) {
          const { sidebarCollapsed, setPreference } = usePreferences.getState()
          setPreference('sidebarCollapsed', !sidebarCollapsed)
        } else {
          ui.setMobileSidebarOpen(!ui.mobileSidebarOpen)
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigate])
}

export default function AppShell() {
  const t = useT()
  const theme = useResolvedTheme()
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const sidebarCollapsed = usePreferences((state) => state.sidebarCollapsed)
  const mobileOpen = useUi((state) => state.mobileSidebarOpen)
  const setMobileSidebarOpen = useUi((state) => state.setMobileSidebarOpen)
  const location = useLocation()
  const [overlayRoot, setOverlayRoot] = useState(null)
  const collapsed = isDesktop && sidebarCollapsed
  const settingsOpen = useUi((state) => state.settingsOpen)
  const installOpen = useUi((state) => state.installOpen)
  const setInstallOpen = useUi((state) => state.setInstallOpen)
  const installGuide = usePwa((state) => state.guide)
  const keyboardOpen = useKeyboardInset()
  // Reading or typing needs the room: no section bar inside a conversation.
  const showSections = !isDesktop && !keyboardOpen && !location.pathname.startsWith('/assistant/c/')

  useBackToClose(!isDesktop && mobileOpen, () => setMobileSidebarOpen(false))
  useFontScale()
  useGlobalShortcuts()

  useEffect(() => {
    setMobileSidebarOpen(false)
  }, [location.pathname, setMobileSidebarOpen])

  // Leaving an ephemeral conversation erases it.
  useEffect(() => {
    purgeEphemeralConversations(location.pathname.match(/^\/assistant\/c\/([^/]+)/)?.[1])
  }, [location.pathname])

  useEffect(() => {
    if (isDesktop) setMobileSidebarOpen(false)
  }, [isDesktop, setMobileSidebarOpen])

  useEffect(() => {
    if (!mobileOpen) return undefined
    document.querySelector('#jp-sidebar button')?.focus()
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setMobileSidebarOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileOpen, setMobileSidebarOpen])

  const drawerHidden = !isDesktop && !mobileOpen

  return (
    <div
      data-theme={theme}
      className="pt-safe relative flex h-(--jp-app-height,100dvh) w-full overflow-hidden bg-canvas text-fg print:block print:h-auto print:overflow-visible"
    >
      <OverlayRootContext value={overlayRoot}>
        <a
          href="#jp-main"
          className="sr-only z-50 rounded-lg bg-surface text-fg focus:not-sr-only focus:px-4 focus:py-2 focus:fixed focus:left-3 focus:top-3"
        >
          {t('Aller au contenu')}
        </a>

        {!isDesktop && mobileOpen && (
          <div
            aria-hidden="true"
            className="fixed inset-0 animate-fade-in bg-(--jp-backdrop) md:hidden"
            style={{ zIndex: 'var(--jp-z-overlay)' }}
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}

        <aside
          id="jp-sidebar"
          aria-label={t('Navigation principale')}
          inert={drawerHidden || undefined}
          style={isDesktop ? undefined : { zIndex: 'var(--jp-z-dialog)' }}
          className={cx(
            'shrink-0 overflow-x-hidden border-r border-line bg-sidebar print:hidden',
            'transition-[width,transform] duration-200 ease-(--jp-ease)',
            isDesktop
              ? collapsed ? 'relative w-(--jp-rail-width)' : 'relative w-(--jp-sidebar-width)'
              : cx('pt-safe pb-safe pl-safe fixed inset-y-0 left-0 w-[min(85vw,var(--jp-sidebar-width))]', mobileOpen ? 'translate-x-0 shadow-pop' : '-translate-x-full'),
          )}
        >
          <Sidebar collapsed={collapsed} isDesktop={isDesktop} />
        </aside>

        <main id="jp-main" className="flex min-w-0 flex-1 flex-col print:block">
          <AppStatusBanner />
          <RouteErrorBoundary resetKey={location.pathname}>
            <Suspense fallback={<PageLoader className="text-fg-muted" />}>
              <Outlet />
            </Suspense>
          </RouteErrorBoundary>
          {showSections && <MobileNav />}
        </main>

        <SearchDialog />
        <Suspense fallback={null}>
          {settingsOpen && <SettingsDialog />}
        </Suspense>
        <InstallDialog open={installOpen} onClose={() => setInstallOpen(false)} guide={installGuide} />
        <ConversationDialogs />
        <VoiceConversation />
        <Toaster />
        <div ref={setOverlayRoot} />
      </OverlayRootContext>
    </div>
  )
}
