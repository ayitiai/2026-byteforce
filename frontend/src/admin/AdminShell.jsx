import { ArrowLeft, Menu, Moon, Sun, X } from 'lucide-react'
import { Suspense, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import LogoMark from '../components/layout/LogoMark.jsx'
import IconButton from '../components/ui/IconButton.jsx'
import { cx } from '../lib/cx.js'
import { useT } from '../lib/i18n.js'
import { useResolvedTheme } from '../hooks/useTheme.js'
import { usePreferences } from '../stores/preferences.store.js'
import { useAdminAccess, useDemoRole } from './core/access.js'
import { ROLES } from './core/permissions.js'
import { visibleSections } from './navigation.js'
import { LoadingRows } from './ui/primitives.jsx'

function Navigation({ onNavigate }) {
  const t = useT()
  const { can } = useAdminAccess()
  return (
    <nav aria-label={t('Navigation du Control Center')} className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
      {visibleSections(can).map((section) => (
        <section key={section.label} className="mt-4 first:mt-1">
          <h2 className="px-3 pb-1 text-[0.6875rem] font-semibold uppercase tracking-wide text-fg-subtle">{t(section.label)}</h2>
          <ul className="space-y-px">
            {section.items.map(({ path, label, icon: Icon }) => (
              <li key={path}>
                <NavLink
                  to={`/admin${path ? `/${path}` : ''}`}
                  end
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cx(
                      'flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors',
                      isActive ? 'bg-primary-soft font-medium text-primary' : 'text-fg-muted hover:bg-hover hover:text-fg',
                    )
                  }
                >
                  <Icon size={16} aria-hidden="true" className="shrink-0" />
                  <span className="truncate">{t(label)}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  )
}

function Brand() {
  return (
    <Link to="/admin" className="flex min-w-0 items-center gap-2 rounded-lg">
      <LogoMark className="size-8" />
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-sm font-semibold text-fg">JuriPredict AI</span>
        <span className="block truncate text-xs text-fg-muted">Control Center</span>
      </span>
    </Link>
  )
}

function DemoRoleSelect() {
  const t = useT()
  const role = useDemoRole((state) => state.role)
  const setRole = useDemoRole((state) => state.setRole)
  return (
    <label className="flex items-center gap-2 text-xs text-fg-muted">
      <span className="max-sm:sr-only">{t('Rôle simulé')}</span>
      <select
        value={role}
        onChange={(event) => setRole(event.target.value)}
        className="h-8 rounded-lg border border-line-strong bg-surface px-2 text-xs text-fg outline-none focus:border-primary"
      >
        {Object.entries(ROLES).map(([id, { label }]) => <option key={id} value={id}>{t(label)}</option>)}
      </select>
    </label>
  )
}

export default function AdminShell() {
  const t = useT()
  const { demo, role, user } = useAdminAccess()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const theme = useResolvedTheme()
  const setPreference = usePreferences((state) => state.setPreference)

  return (
    <div className="flex h-dvh overflow-hidden">
      {drawerOpen && (
        <div aria-hidden="true" className="fixed inset-0 z-30 bg-(--jp-backdrop) lg:hidden" onClick={() => setDrawerOpen(false)} />
      )}
      <aside
        aria-label={t('Barre latérale')}
        className={cx(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-sidebar transition-transform duration-200 lg:static lg:translate-x-0',
          drawerOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-14 shrink-0 items-center justify-between px-4">
          <Brand />
          <IconButton label={t('Fermer la navigation')} size="sm" tooltip={false} className="lg:hidden" onClick={() => setDrawerOpen(false)}>
            <X size={18} aria-hidden="true" />
          </IconButton>
        </div>
        <Navigation onNavigate={() => setDrawerOpen(false)} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-3 sm:px-5">
          <IconButton label={t('Ouvrir la navigation')} tooltip={false} className="lg:hidden" onClick={() => setDrawerOpen(true)}>
            <Menu size={20} aria-hidden="true" />
          </IconButton>
          <div className="flex-1" />
          {demo ? <DemoRoleSelect /> : <span className="truncate text-xs text-fg-muted">{user?.email} · {t(ROLES[role]?.label)}</span>}
          <IconButton
            label={t(theme === 'dark' ? 'Basculer vers le thème clair' : 'Basculer vers le thème sombre')}
            tooltipPlacement="bottom"
            onClick={() => setPreference('theme', theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
          </IconButton>
          <Link to="/assistant" className="ml-2 inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-fg-muted hover:bg-hover hover:text-fg">
            <ArrowLeft size={15} aria-hidden="true" /> <span className="max-sm:sr-only">{t('Retour à l’application')}</span>
          </Link>
        </header>

        {demo && (
          <p role="status" className="flex shrink-0 items-center gap-2 border-b border-warning/30 bg-warning-soft px-3 py-2 text-xs text-fg sm:px-5">
            {t('Navigation locale de développement : toutes les données viennent de l’API NestJS; une ressource indisponible affiche une erreur serveur.')}
          </p>
        )}

        <main className="relative min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-6xl">
            <Suspense fallback={<LoadingRows />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  )
}
