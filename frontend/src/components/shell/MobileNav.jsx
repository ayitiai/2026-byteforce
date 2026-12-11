import { BookOpen, Bookmark, Library, MessageSquareText } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { cx } from '../../lib/cx.js'
import { useT } from '../../lib/i18n.js'

const SECTIONS = [
  { to: '/assistant', label: 'Assistant', icon: MessageSquareText },
  { to: '/base-juridique', label: 'Recherche', icon: BookOpen },
  { to: '/ressources', label: 'Textes', icon: Library },
  { to: '/bibliotheque', label: 'Enregistrés', icon: Bookmark },
]

/** Main sections on phones, one touch away. Hidden on screens too low to spare the room. */
export default function MobileNav() {
  const t = useT()
  return (
    <nav
      aria-label={t('Sections')}
      className="pb-safe shrink-0 border-t border-line bg-surface print:hidden [@media(max-height:26rem)]:hidden"
    >
      <ul className="grid grid-cols-4">
        {SECTIONS.map(({ to, label, icon: Icon }) => (
          <li key={to} className="min-w-0">
            <NavLink
              to={to}
              className={({ isActive }) =>
                cx(
                  'flex h-14 flex-col items-center justify-center gap-0.5 border-t-2 text-xs font-medium -outline-offset-2!',
                  isActive ? 'border-primary text-link' : 'border-transparent text-fg-muted',
                )
              }
            >
              <Icon size={20} aria-hidden="true" />
              <span className="max-w-full truncate px-1">{t(label)}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
