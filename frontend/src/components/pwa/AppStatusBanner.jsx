import { RefreshCw, WifiOff } from 'lucide-react'
import { cx } from '../../lib/cx.js'
import { useT } from '../../lib/i18n.js'
import { applyUpdate, dismissUpdate, usePwa } from '../../lib/pwa.js'
import { useConversations } from '../../stores/conversations.store.js'

// `themed` inside the app shell (tokens), `dark` on the navy public layout.
const SURFACES = {
  themed: {
    offline: 'border-line bg-warning-soft text-fg',
    update: 'border-line bg-primary-soft text-fg',
    primary: 'bg-primary text-on-primary hover:bg-primary-hover',
    secondary: 'text-fg-muted hover:bg-hover hover:text-fg',
  },
  dark: {
    offline: 'border-white/10 bg-amber-100 text-amber-950',
    update: 'border-white/10 bg-navy-2 text-white',
    primary: 'bg-info text-navy hover:bg-info-hover',
    secondary: 'text-slate-200 hover:bg-white/10 hover:text-white',
  },
}

/**
 * Connectivity and new-version notices, in the page flow (never covering the
 * composer). The update is applied only on request and never while an answer
 * is being written: reloading then would interrupt it.
 */
export default function AppStatusBanner({ surface = 'themed' }) {
  const t = useT()
  const online = usePwa((state) => state.online)
  const updateReady = usePwa((state) => state.updateReady)
  const answering = useConversations((state) => Object.keys(state.pending).length > 0)
  const tone = SURFACES[surface] ?? SURFACES.themed

  if (online && !updateReady) return null

  return (
    <div className="shrink-0 print:hidden">
      {!online && (
        <p role="status" className={cx('flex items-center justify-center gap-2 border-b px-4 py-2 text-center text-sm', tone.offline)}>
          <WifiOff size={15} aria-hidden="true" className="shrink-0" />
          {t('Vous êtes hors ligne. Les questions et les sources nécessitent une connexion ; rien n’est inventé hors ligne.')}
        </p>
      )}
      {updateReady && (
        <div
          role="status"
          className={cx('flex flex-wrap items-center justify-center gap-x-3 gap-y-2 border-b px-4 py-2 text-sm', tone.update)}
        >
          <p className="text-center">
            {t('Une nouvelle version de JuriPredict est prête.')}{' '}
            {answering ? t('Elle pourra être installée à la fin de la réponse en cours.') : t('La page sera rechargée.')}
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={answering}
              onClick={() => applyUpdate()}
              className={cx(
                'inline-flex h-9 items-center gap-1.5 rounded-lg px-3 font-semibold transition pointer-coarse:h-11 disabled:cursor-not-allowed disabled:opacity-60',
                tone.primary,
              )}
            >
              <RefreshCw size={14} aria-hidden="true" /> {t('Mettre à jour')}
            </button>
            <button
              type="button"
              onClick={dismissUpdate}
              className={cx('inline-flex h-9 items-center rounded-lg px-3 transition pointer-coarse:h-11', tone.secondary)}
            >
              {t('Plus tard')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
