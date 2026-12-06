import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { purgeEphemeralConversations } from '../../hooks/useChat.js'
import { DESKTOP_QUERY, useMediaQuery } from '../../hooks/useMediaQuery.js'
import { useFontScale, useResolvedTheme } from '../../hooks/useTheme.js'
import { cx } from '../../lib/cx.js'
import { focusComposer } from '../../lib/platform.js'
import { useT } from '../../lib/i18n.js'
import { usePwa } from '../../lib/pwa.js'
import { usePreferences } from '../../stores/preferences.store.js'
import { useUi } from '../../stores/ui.store.js'
import VoiceConversation from '../chat/VoiceConversation.jsx'
import SettingsDialog from '../settings/SettingsDialog.jsx'
import { OverlayRootContext } from '../ui/overlay.js'
import PageLoader from '../ui/PageLoader.jsx'
import Toaster from '../ui/Toaster.jsx'
import ConversationDialogs from './ConversationDialogs.jsx'
import SearchDialog from './SearchDialog.jsx'
import Sidebar from './Sidebar.jsx'

/** Shown when the device is offline: answers need the network (nothing is invented offline). */
function OfflineBanner() {
  const t = useT()
  const online = usePwa((state) => state.online)
  if (online) return null
  return (
    <p role="status" className="shrink-0 border-b border-line bg-warning-soft px-4 py-2 text-center text-sm text-fg print:hidden">
      {t('Vous êtes hors ligne. Les questions et les sources nécessitent une connexion ; rien n’est inventé hors ligne.')}
    </p>
  )
}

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
    const handleKeyDown = (event) => event.key === 'Escape' && setMobileSidebarOpen(false)
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileOpen, setMobileSidebarOpen])

  const drawerHidden = !isDesktop && !mobileOpen

  return (
    <div
      data-theme={theme}
      className="relative flex h-dvh w-full overflow-hidden bg-canvas text-fg print:block print:h-auto print:overflow-visible"
    >
      <OverlayRootContext value={overlayRoot}>
        <a
          href="#jp-main"
          className="sr-only z-50 rounded-lg bg-surface px-4 py-2 text-fg focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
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
              : cx('fixed inset-y-0 left-0 w-[min(85vw,var(--jp-sidebar-width))]', mobileOpen ? 'translate-x-0 shadow-pop' : '-translate-x-full'),
          )}
        >
          <Sidebar collapsed={collapsed} isDesktop={isDesktop} />
        </aside>

        <main id="jp-main" className="flex min-w-0 flex-1 flex-col print:block">
          <OfflineBanner />
          <Suspense fallback={<PageLoader className="text-fg-muted" />}>
            <Outlet />
          </Suspense>
        </main>

        <SearchDialog />
        <SettingsDialog />
        <ConversationDialogs />
        <VoiceConversation />
        <Toaster />
        <div ref={setOverlayRoot} />
      </OverlayRootContext>
    </div>
  )
}
