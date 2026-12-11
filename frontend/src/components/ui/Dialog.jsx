import { X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useBackToClose } from '../../hooks/useBackToClose.js'
import { cx } from '../../lib/cx.js'
import { useT } from '../../lib/i18n.js'
import IconButton from './IconButton.jsx'
import { useOverlayRoot } from './overlay.js'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

const SIZES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-3xl',
  full: 'max-w-none',
}

/**
 * Modal dialog with focus trap, Escape to close and focus restoration.
 * Put data-autofocus on the element that should receive initial focus.
 */
export default function Dialog({
  open,
  onClose,
  title,
  description,
  size = 'md',
  footer,
  className,
  bodyClassName,
  hideTitle = false,
  children,
}) {
  const panelRef = useRef(null)
  const overlayRoot = useOverlayRoot()
  const t = useT()
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    if (!open) return undefined
    const previouslyFocused = document.activeElement
    const panel = panelRef.current
    const initial = panel?.querySelector('[data-autofocus]') ?? panel?.querySelector(FOCUSABLE) ?? panel
    initial?.focus({ preventScroll: true })
    return () => {
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true })
      }
    }
  }, [open])

  useBackToClose(open, onClose)

  if (!open) return null

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      event.preventDefault()
      onClose()
      return
    }
    if (event.key !== 'Tab') return
    // Nested dialogs: only the innermost one traps focus.
    event.stopPropagation()
    const focusable = Array.from(panelRef.current.querySelectorAll(FOCUSABLE)).filter(
      (element) => element.offsetParent !== null || element === document.activeElement,
    )
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return createPortal(
    <div
      className={cx(
        'fixed inset-x-0 top-0 flex h-(--jp-app-height,100dvh) animate-fade-in justify-center bg-(--jp-backdrop)',
        size === 'full' ? 'items-stretch' : 'items-end p-0 sm:items-center sm:p-4',
      )}
      style={{ zIndex: 'var(--jp-z-dialog)' }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={cx(
          'pb-safe px-safe flex w-full animate-rise-in flex-col overflow-hidden bg-surface text-fg outline-none',
          size === 'full'
            ? 'pt-safe h-(--jp-app-height,100dvh)'
            : 'max-h-[min(calc(var(--jp-app-height,100dvh)*0.9),48rem)] rounded-t-3xl border border-line shadow-pop sm:rounded-3xl',
          SIZES[size],
          className,
        )}
      >
        <header className={cx('flex items-start gap-3 px-5 pt-5', hideTitle && 'sr-only')}>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-sm leading-relaxed text-fg-muted">{description}</p>
            )}
          </div>
          {!hideTitle && (
            <IconButton label={t('Fermer')} size="sm" onClick={onClose} tooltip={false}>
              <X size={18} aria-hidden="true" />
            </IconButton>
          )}
        </header>
        <div className={cx('min-h-0 flex-1 overflow-y-auto px-5 py-4', bodyClassName)}>{children}</div>
        {footer && (
          <footer className="flex flex-col-reverse gap-2 border-t border-line px-5 py-4 sm:flex-row sm:justify-end">
            {footer}
          </footer>
        )}
      </section>
    </div>,
    overlayRoot,
  )
}
