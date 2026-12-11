import {
  AlertTriangle,
  Archive,
  BookOpen,
  Bookmark,
  ChevronRight,
  GraduationCap,
  Library,
  LogIn,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  SquarePen,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { roleFromUser } from '../../admin/core/permissions.js'
import { cx } from '../../lib/cx.js'
import { groupByDate } from '../../lib/dates.js'
import { useT } from '../../lib/i18n.js'
import { purgePersonalData } from '../../lib/localData.js'
import { useInstall } from '../../hooks/useInstall.js'
import { usePwa } from '../../lib/pwa.js'
import { focusComposer, SHORTCUTS } from '../../lib/platform.js'
import { signOut } from '../../services/auth.js'
import { stopGeneration } from '../../hooks/useChat.js'
import { useConversations } from '../../stores/conversations.store.js'
import { usePreferences } from '../../stores/preferences.store.js'
import { displayName, useSession } from '../../stores/session.store.js'
import { toast } from '../../stores/toast.store.js'
import { useUi } from '../../stores/ui.store.js'
import LogoMark from '../layout/LogoMark.jsx'
import Menu from '../ui/Menu.jsx'
import Tooltip from '../ui/Tooltip.jsx'
import ConversationItem from './ConversationItem.jsx'

/** « Installer l'application » (PWA): shown only when the browser allows it. */
function InstallAppItem({ collapsed }) {
  const t = useT()
  const install = useInstall()
  const setMobileSidebarOpen = useUi((state) => state.setMobileSidebarOpen)
  if (!install) return null
  return (
    <NavItem
      icon={Smartphone}
      label={t('Installer l’application')}
      collapsed={collapsed}
      onClick={() => {
        setMobileSidebarOpen(false)
        install()
      }}
    />
  )
}

function NavItem({ icon: Icon, label, to, onClick, shortcut, collapsed, end }) {
  const content = (
    <>
      <Icon size={18} aria-hidden="true" className="shrink-0" />
      <span className={cx('truncate', collapsed && 'sr-only')}>{label}</span>
      {shortcut && !collapsed && (
        <kbd className="ml-auto hidden font-sans text-xs text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100 md:inline">
          {shortcut}
        </kbd>
      )}
    </>
  )
  const className = cx(
    'group flex h-9 items-center gap-3 rounded-xl text-sm transition-colors pointer-coarse:h-11',
    collapsed ? 'w-9 justify-center' : 'w-full px-2.5',
  )

  return (
    <li>
      <Tooltip label={label} shortcut={shortcut} placement="right" disabled={!collapsed} className="w-full">
        {to ? (
          <NavLink
            to={to}
            end={end}
            className={({ isActive }) =>
              cx(className, isActive ? 'bg-hover font-medium text-fg' : 'text-fg hover:bg-hover')
            }
          >
            {content}
          </NavLink>
        ) : (
          <button type="button" onClick={onClick} className={cx(className, 'text-fg hover:bg-hover')}>
            {content}
          </button>
        )}
      </Tooltip>
    </li>
  )
}

function HistorySection({ label, conversations }) {
  return (
    <section className="mt-4 first:mt-0" aria-label={label}>
      <h3 className="px-3 pb-1 text-xs font-medium text-fg-subtle">{label}</h3>
      <ul className="space-y-px">
        {conversations.map((conversation) => (
          <ConversationItem key={conversation.id} conversation={conversation} />
        ))}
      </ul>
    </section>
  )
}

function ConversationHistory() {
  const t = useT()
  const conversations = useConversations((state) => state.conversations)
  const loadError = useConversations((state) => state.loadError)
  const persistError = useConversations((state) => state.persistError)
  const historyEnabled = usePreferences((state) => state.history)
  const [archivesOpen, setArchivesOpen] = useState(false)

  const { pinned, groups, archived } = useMemo(() => {
    const active = conversations.filter((conversation) => !conversation.archived && !conversation.ephemeral)
    return {
      pinned: active
        .filter((conversation) => conversation.pinned)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      groups: groupByDate(active.filter((conversation) => !conversation.pinned)),
      archived: conversations
        .filter((conversation) => conversation.archived)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    }
  }, [conversations])

  const warning = loadError || persistError || (!historyEnabled && t('Historique désactivé : les conversations disparaîtront à la fermeture de la page.'))

  return (
    <nav aria-label={t('Historique des conversations')} className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 pt-1">
      {warning && (
        <p className="mx-1 mb-3 flex gap-2 rounded-xl bg-warning-soft p-2.5 text-xs leading-snug text-warning">
          <AlertTriangle size={14} className="mt-px shrink-0" aria-hidden="true" />
          {warning}
        </p>
      )}
      {pinned.length > 0 && <HistorySection label={t('Épinglées')} conversations={pinned} />}
      {groups.map((group) => (
        <HistorySection key={group.id} label={t(group.label)} conversations={group.items} />
      ))}
      {!pinned.length && !groups.length && (
        <p className="px-3 py-2 text-sm leading-relaxed text-fg-subtle">
          {t('Vos conversations apparaîtront ici.')}
        </p>
      )}
      {archived.length > 0 && (
        <section className="mt-4">
          <button
            type="button"
            onClick={() => setArchivesOpen((open) => !open)}
            aria-expanded={archivesOpen}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-1 text-xs font-medium text-fg-subtle hover:text-fg"
          >
            <Archive size={13} aria-hidden="true" />
            {t('Archivées ({count})', { count: archived.length })}
            <ChevronRight size={13} aria-hidden="true" className={cx('ml-auto transition-transform', archivesOpen && 'rotate-90')} />
          </button>
          {archivesOpen && (
            <ul className="mt-1 space-y-px">
              {archived.map((conversation) => (
                <ConversationItem key={conversation.id} conversation={conversation} />
              ))}
            </ul>
          )}
        </section>
      )}
    </nav>
  )
}

function AccountButton({ collapsed }) {
  const navigate = useNavigate()
  const t = useT()
  const user = useSession((state) => state.user)
  const name = displayName(user)

  // Signing out also erases what this device kept about the person's legal
  // questions. Nothing is deleted server-side: sessions and data live in Supabase.
  async function handleSignOut() {
    try {
      await signOut()
    } catch (error) {
      toast({ tone: 'danger', title: t('Déconnexion impossible'), description: error.message })
      return
    }
    useConversations.getState().conversations.forEach(({ id }) => stopGeneration(id))
    purgePersonalData()
    toast({ tone: 'success', title: t('Déconnexion réussie') })
  }

  if (!user) {
    return (
      <Tooltip label={t('Se connecter')} placement="right" disabled={!collapsed} className="w-full">
        <Link
          to="/connexion"
          className={cx('mt-1 flex items-center gap-3 rounded-xl text-left hover:bg-hover', collapsed ? 'size-9 justify-center' : 'w-full p-2')}
          aria-label={collapsed ? t('Se connecter') : undefined}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-canvas" aria-hidden="true">
            <LogIn size={15} />
          </span>
          {!collapsed && (
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-sm font-medium text-fg">{t('Mode invité')}</span>
              <span className="block truncate text-xs text-fg-muted">{t('Se connecter · historique local')}</span>
            </span>
          )}
        </Link>
      </Tooltip>
    )
  }

  return (
    <Menu
      label={t('Compte')}
      placement="top-start"
      header={user.email}
      items={[
        ...(roleFromUser(user)
          ? [{ id: 'admin', label: t('Administration'), icon: ShieldCheck, onSelect: () => navigate('/admin') }]
          : []),
        {
          id: 'sign-out',
          label: t('Se déconnecter'),
          icon: LogOut,
          onSelect: handleSignOut,
        },
      ]}
      trigger={(triggerProps) => (
        <button
          type="button"
          {...triggerProps}
          aria-label={collapsed ? t('Compte de {name}', { name }) : undefined}
          className={cx('mt-1 flex items-center gap-3 rounded-xl text-left hover:bg-hover', collapsed ? 'size-9 justify-center' : 'w-full p-2')}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold uppercase text-on-primary" aria-hidden="true">
            {name.slice(0, 1)}
          </span>
          {!collapsed && (
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-medium text-fg">{name}</span>
              <span className="block truncate text-xs text-fg-muted">{t('Compte connecté')}</span>
            </span>
          )}
        </button>
      )}
    />
  )
}

export default function Sidebar({ collapsed, isDesktop }) {
  const t = useT()
  const navigate = useNavigate()
  const setPreference = usePreferences((state) => state.setPreference)
  const setMobileSidebarOpen = useUi((state) => state.setMobileSidebarOpen)
  const setSearchOpen = useUi((state) => state.setSearchOpen)
  const standalone = usePwa((state) => state.standalone)
  const setSettingsOpen = useUi((state) => state.setSettingsOpen)

  function startConversation() {
    setMobileSidebarOpen(false)
    navigate('/assistant')
    focusComposer()
  }

  return (
    <div className="flex h-full flex-col">
      <div className={cx('flex h-14 shrink-0 items-center gap-2', collapsed ? 'justify-center px-2' : 'px-3')}>
        {!collapsed && (
          // The installed app starts on the assistant; the website home page presents it.
          <Link to={standalone ? '/assistant' : '/'} className="flex min-w-0 flex-1 items-center gap-2 rounded-xl p-1" aria-label={t('Accueil JuriPredict')}>
            <LogoMark className="size-8" />
            <span className="truncate font-semibold tracking-tight text-fg">JuriPredict</span>
          </Link>
        )}
        {isDesktop ? (
          <Tooltip
            label={t(collapsed ? 'Ouvrir la barre latérale' : 'Fermer la barre latérale')}
            shortcut={SHORTCUTS.toggleSidebar}
            placement={collapsed ? 'right' : 'bottom'}
          >
            <button
              type="button"
              onClick={() => setPreference('sidebarCollapsed', !collapsed)}
              aria-label={t(collapsed ? 'Ouvrir la barre latérale' : 'Fermer la barre latérale')}
              aria-expanded={!collapsed}
              aria-controls="jp-sidebar"
              className="grid size-9 place-items-center rounded-xl text-fg-muted hover:bg-hover hover:text-fg"
            >
              {collapsed ? <PanelLeftOpen size={19} aria-hidden="true" /> : <PanelLeftClose size={19} aria-hidden="true" />}
            </button>
          </Tooltip>
        ) : (
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label={t('Fermer la navigation')}
            className="grid size-10 place-items-center rounded-xl text-fg-muted hover:bg-hover hover:text-fg"
          >
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>

      <ul className={cx('shrink-0 space-y-px pb-2', collapsed ? 'flex flex-col items-center px-2' : 'px-2')}>
        <NavItem icon={SquarePen} label={t('Nouvelle conversation')} shortcut={SHORTCUTS.newConversation} collapsed={collapsed} onClick={startConversation} />
        <NavItem icon={BookOpen} label={t('Recherche juridique')} to="/base-juridique" collapsed={collapsed} />
        <NavItem icon={Library} label={t('Textes et ressources')} to="/ressources" collapsed={collapsed} />
        <NavItem icon={Bookmark} label={t('Mes enregistrements')} to="/bibliotheque" collapsed={collapsed} />
        <NavItem icon={GraduationCap} label={t('Guides')} to="/skills" collapsed={collapsed} />
        <NavItem
          icon={Search}
          label={t('Historique')}
          shortcut={SHORTCUTS.search}
          collapsed={collapsed}
          onClick={() => {
            setMobileSidebarOpen(false)
            setSearchOpen(true)
          }}
        />
      </ul>

      {collapsed ? <div className="flex-1" /> : <ConversationHistory />}

      <div className={cx('shrink-0 border-t border-line p-2', collapsed && 'flex flex-col items-center')}>
        <ul>
          <InstallAppItem collapsed={collapsed} />
          <NavItem icon={Settings} label={t('Paramètres')} collapsed={collapsed} onClick={() => {
            setMobileSidebarOpen(false)
            setSettingsOpen(true)
          }} />
        </ul>
        <AccountButton collapsed={collapsed} />
        {!isDesktop && (
          <nav aria-label={t('Informations')} className="flex flex-wrap gap-x-4 px-2.5 text-xs">
            <Link to="/support" className="tap text-fg-muted hover:underline">{t('Support')}</Link>
            <Link to="/a-propos" className="tap text-fg-muted hover:underline">{t('À propos')}</Link>
            <Link to="/avertissement-juridique" className="tap text-fg-muted hover:underline">{t('Avertissement juridique')}</Link>
          </nav>
        )}
      </div>
    </div>
  )
}
