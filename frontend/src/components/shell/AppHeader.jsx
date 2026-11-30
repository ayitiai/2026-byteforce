import { Menu, SquarePen } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { focusComposer } from '../../lib/platform.js'
import { useT } from '../../lib/i18n.js'
import { useUi } from '../../stores/ui.store.js'
import IconButton from '../ui/IconButton.jsx'

/**
 * Contextual top bar rendered by each shell page.
 * `leading` replaces the title (e.g. the profile selector), `actions` sit on the right.
 */
export default function AppHeader({ title, leading, actions }) {
  const navigate = useNavigate()
  const t = useT()
  const setMobileSidebarOpen = useUi((state) => state.setMobileSidebarOpen)

  return (
    <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line/70 bg-canvas/80 px-2 backdrop-blur print:hidden sm:px-3">
      <IconButton
        label={t('Ouvrir la navigation')}
        className="md:hidden"
        tooltip={false}
        size="lg"
        onClick={() => setMobileSidebarOpen(true)}
      >
        <Menu size={20} aria-hidden="true" />
      </IconButton>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {leading ?? <h1 className="truncate px-2 font-heading text-base font-bold tracking-tight text-fg">{title}</h1>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {actions}
        <IconButton
          label={t('Nouvelle conversation')}
          className="md:hidden"
          tooltip={false}
          size="lg"
          onClick={() => {
            navigate('/assistant')
            focusComposer()
          }}
        >
          <SquarePen size={19} aria-hidden="true" />
        </IconButton>
      </div>
    </header>
  )
}
