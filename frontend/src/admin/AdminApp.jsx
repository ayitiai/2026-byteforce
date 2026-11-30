import { SearchX, ShieldAlert } from 'lucide-react'
import { lazy, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import EmptyState from '../components/ui/EmptyState.jsx'
import { OverlayRootContext } from '../components/ui/overlay.js'
import Toaster from '../components/ui/Toaster.jsx'
import { useT } from '../lib/i18n.js'
import { useResolvedTheme } from '../hooks/useTheme.js'
import AdminGuard from './AdminGuard.jsx'
import AdminShell from './AdminShell.jsx'
import { useAdminAccess } from './core/access.js'
import { ADMIN_ROUTES } from './navigation.js'

const PAGES = ADMIN_ROUTES.map(({ path, permission, load, page }) => ({
  path,
  permission,
  Page: lazy(() => load().then((module) => ({ default: module[page] }))),
}))

function ProtectedPage({ page: Page, permission }) {
  const t = useT()
  const { can } = useAdminAccess()
  if (!can(permission)) {
    return <EmptyState icon={ShieldAlert} title={t('Accès refusé')} description={t('Votre rôle ne donne pas accès à cette page.')} />
  }
  return <Page />
}

function NotFound() {
  const t = useT()
  return <EmptyState icon={SearchX} title={t('Page introuvable')} />
}

/** JuriPredict AI Control Center, mounted on /admin/*. */
export default function AdminApp() {
  const [overlayRoot, setOverlayRoot] = useState(null)
  const theme = useResolvedTheme()

  return (
    <div data-theme={theme === 'light' ? 'admin-light' : 'admin'} className="relative min-h-dvh bg-canvas text-fg">
      <OverlayRootContext value={overlayRoot}>
        <AdminGuard>
          <Routes>
            <Route element={<AdminShell />}>
              {PAGES.map(({ path, permission, Page }) => (
                <Route
                  key={path}
                  {...(path ? { path } : { index: true })}
                  element={<ProtectedPage page={Page} permission={permission} />}
                />
              ))}
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </AdminGuard>
        <Toaster />
        <div ref={setOverlayRoot} />
      </OverlayRootContext>
    </div>
  )
}
