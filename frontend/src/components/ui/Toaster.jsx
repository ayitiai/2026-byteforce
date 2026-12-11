import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { createPortal } from 'react-dom'
import { cx } from '../../lib/cx.js'
import { useT } from '../../lib/i18n.js'
import { useToasts } from '../../stores/toast.store.js'
import { useOverlayRoot } from './overlay.js'

const TONES = {
  info: { icon: Info, className: 'text-link' },
  success: { icon: CheckCircle2, className: 'text-success' },
  warning: { icon: AlertTriangle, className: 'text-warning' },
  danger: { icon: XCircle, className: 'text-danger' },
}

export default function Toaster() {
  const t = useT()
  const toasts = useToasts((state) => state.toasts)
  const dismiss = useToasts((state) => state.dismiss)
  const overlayRoot = useOverlayRoot()

  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] flex flex-col items-center gap-2 px-4"
      style={{ zIndex: 'var(--jp-z-toast)' }}
    >
      {toasts.map(({ id, title, description, tone, action }) => {
        const { icon: Icon, className } = TONES[tone] ?? TONES.info
        return (
          <div
            key={id}
            role={tone === 'danger' ? 'alert' : 'status'}
            className="pointer-events-auto flex w-full max-w-sm animate-rise-in items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 text-sm text-fg shadow-pop"
          >
            <Icon size={18} aria-hidden="true" className={cx('mt-0.5 shrink-0', className)} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{title}</p>
              {description && <p className="mt-0.5 leading-snug text-fg-muted">{description}</p>}
            </div>
            {action && (
              <button
                type="button"
                onClick={() => {
                  action.onSelect()
                  dismiss(id)
                }}
                className="tap shrink-0 rounded-md px-1.5 font-semibold text-link hover:underline"
              >
                {action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(id)}
              aria-label={t('Fermer la notification')}
              className="grid size-6 shrink-0 place-items-center rounded-md text-fg-subtle hover:bg-hover hover:text-fg"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )
      })}
    </div>,
    overlayRoot,
  )
}
