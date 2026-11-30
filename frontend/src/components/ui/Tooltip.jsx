import { useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cx } from '../../lib/cx.js'
import { floatingPosition, useOverlayRoot } from './overlay.js'

const SHOW_DELAY = 350

/**
 * Hover/focus tooltip. The wrapped control keeps its own accessible name;
 * the tooltip is a visual hint, linked with aria-describedby when it differs.
 */
export default function Tooltip({ label, shortcut, placement = 'bottom', disabled, className, children }) {
  const anchorRef = useRef(null)
  const tooltipRef = useRef(null)
  const timerRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState(null)
  const overlayRoot = useOverlayRoot()
  const id = useId()

  useLayoutEffect(() => {
    if (!open || !anchorRef.current || !tooltipRef.current) return
    setPosition(
      floatingPosition(
        anchorRef.current.getBoundingClientRect(),
        tooltipRef.current.getBoundingClientRect(),
        placement,
      ),
    )
  }, [open, placement])

  function show() {
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setOpen(true), SHOW_DELAY)
  }

  function hide() {
    clearTimeout(timerRef.current)
    setOpen(false)
    setPosition(null)
  }

  if (disabled) return children

  return (
    <span
      ref={anchorRef}
      className={cx('inline-flex', className)}
      onPointerEnter={(event) => event.pointerType === 'mouse' && show()}
      onPointerLeave={hide}
      onFocus={(event) => event.target.matches(':focus-visible') && show()}
      onBlur={hide}
      onKeyDown={(event) => event.key === 'Escape' && hide()}
      onClick={hide}
    >
      {children}
      {open &&
        createPortal(
          <span
            ref={tooltipRef}
            id={id}
            role="tooltip"
            style={{
              position: 'fixed',
              top: position?.top ?? -9999,
              left: position?.left ?? -9999,
              zIndex: 'var(--jp-z-popover)',
            }}
            className="pointer-events-none flex animate-fade-in items-center gap-2 whitespace-nowrap rounded-lg bg-secondary px-2.5 py-1.5 text-xs font-medium text-canvas shadow-pop"
          >
            {label}
            {shortcut && <kbd className="font-sans opacity-70">{shortcut}</kbd>}
          </span>,
          overlayRoot,
        )}
    </span>
  )
}
