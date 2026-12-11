import { Check } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useBackToClose } from '../../hooks/useBackToClose.js'
import { cx } from '../../lib/cx.js'
import { floatingPosition, useOverlayRoot } from './overlay.js'

/**
 * Accessible dropdown menu.
 *
 * trigger: render function receiving the props to spread on the trigger button.
 * items: [{ id, label, description?, icon?, onSelect, danger?, checked?, disabled?, separatorBefore? }]
 * Items with a boolean `checked` render as radio items, or as checkboxes with
 * `type: 'checkbox'`. `keepOpen` keeps the menu open after selection;
 * `disabled` items stay focusable (aria-disabled). `leading` replaces the icon.
 * `type: 'heading'` renders a non-interactive section label.
 */
export default function Menu({ label, trigger, items, header, footer, placement = 'bottom-start', className }) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const focusFirstRef = useRef(false)
  const overlayRoot = useOverlayRoot()
  const menuId = useId()

  function close({ restoreFocus = true } = {}) {
    setOpen(false)
    setPosition(null)
    if (restoreFocus) triggerRef.current?.focus()
  }

  function openMenu(fromKeyboard) {
    focusFirstRef.current = fromKeyboard
    setOpen(true)
  }

  useBackToClose(open, close)

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !menuRef.current) return
    setPosition(
      floatingPosition(
        triggerRef.current.getBoundingClientRect(),
        menuRef.current.getBoundingClientRect(),
        placement,
      ),
    )
    const items = menuItems()
    ;(items.find((item) => item.getAttribute('aria-checked') === 'true') ?? items[0])?.focus({
      preventScroll: true,
    })
    if (!focusFirstRef.current) menuRef.current.focus({ preventScroll: true })
  }, [open, placement])

  useEffect(() => {
    if (!open) return undefined
    function handlePointerDown(event) {
      if (menuRef.current?.contains(event.target) || triggerRef.current?.contains(event.target)) return
      close({ restoreFocus: false })
    }
    function handleViewportChange(event) {
      if (menuRef.current?.contains(event.target)) return
      close({ restoreFocus: false })
    }
    document.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('resize', handleViewportChange)
    window.addEventListener('scroll', handleViewportChange, true)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('resize', handleViewportChange)
      window.removeEventListener('scroll', handleViewportChange, true)
    }
  }, [open])

  function menuItems() {
    return Array.from(menuRef.current?.querySelectorAll('[role^="menuitem"]') ?? [])
  }

  function handleMenuKeyDown(event) {
    const items = menuItems()
    const index = items.indexOf(document.activeElement)
    const focusAt = (next) => items[(next + items.length) % items.length]?.focus()
    if (event.key === 'ArrowDown') focusAt(index + 1)
    else if (event.key === 'ArrowUp') focusAt(index < 0 ? -1 : index - 1)
    else if (event.key === 'Home') focusAt(0)
    else if (event.key === 'End') focusAt(-1)
    else if (event.key === 'Escape') close()
    else if (event.key === 'Tab') close({ restoreFocus: false })
    else return
    event.preventDefault()
    event.stopPropagation()
  }

  const triggerProps = {
    ref: triggerRef,
    'aria-haspopup': 'menu',
    'aria-expanded': open,
    'aria-controls': open ? menuId : undefined,
    onClick: (event) => {
      event.stopPropagation()
      if (open) close({ restoreFocus: false })
      else openMenu(event.detail === 0)
    },
    onKeyDown: (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        openMenu(true)
      }
    },
  }

  return (
    <>
      {trigger(triggerProps)}
      {open &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label={label}
            tabIndex={-1}
            onKeyDown={handleMenuKeyDown}
            style={{
              position: 'fixed',
              top: position?.top ?? -9999,
              left: position?.left ?? -9999,
              zIndex: 'var(--jp-z-popover)',
            }}
            className={cx(
              'min-w-52 max-w-[min(22rem,calc(100vw-1rem))] animate-pop-in rounded-2xl border border-line bg-surface p-1.5 text-sm text-fg shadow-pop outline-none',
              className,
            )}
          >
            {header && <div className="px-2.5 pb-1.5 pt-1 text-xs font-medium text-fg-subtle">{header}</div>}
            {items.map((item) => {
              if (item.type === 'heading') {
                return (
                  <div key={item.id} role="presentation">
                    {item.separatorBefore && <div role="separator" className="mx-2 my-1 h-px bg-line" />}
                    <p className="px-2.5 pb-1 pt-2 text-xs font-medium text-fg-subtle">{item.label}</p>
                  </div>
                )
              }
              const isCheckbox = item.type === 'checkbox'
              const isRadio = !isCheckbox && typeof item.checked === 'boolean'
              const Icon = item.icon
              return (
                <div key={item.id}>
                  {item.separatorBefore && <div role="separator" className="mx-2 my-1 h-px bg-line" />}
                  <button
                    type="button"
                    role={isCheckbox ? 'menuitemcheckbox' : isRadio ? 'menuitemradio' : 'menuitem'}
                    aria-checked={isRadio || isCheckbox ? item.checked : undefined}
                    // aria-disabled keeps unavailable items reachable and announced.
                    aria-disabled={item.disabled || undefined}
                    tabIndex={-1}
                    onClick={() => {
                      if (item.disabled) return
                      if (!item.keepOpen) close()
                      item.onSelect?.()
                    }}
                    className={cx(
                      'flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left outline-none transition-colors hover:bg-hover focus-visible:bg-hover focus:bg-hover aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
                      item.danger && 'text-danger',
                    )}
                  >
                    {item.leading && <span aria-hidden="true" className="mt-px shrink-0">{item.leading}</span>}
                    {Icon && <Icon size={16} aria-hidden="true" className="mt-0.5 shrink-0" />}
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{item.label}</span>
                      {item.description && (
                        <span className="mt-0.5 block text-xs leading-snug text-fg-muted">{item.description}</span>
                      )}
                    </span>
                    {isRadio && item.checked && (
                      <Check size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-link" />
                    )}
                    {isCheckbox && (
                      <span
                        aria-hidden="true"
                        className={cx(
                          'mt-0.5 grid size-4 shrink-0 place-items-center rounded border',
                          item.checked ? 'border-primary bg-primary text-on-primary' : 'border-line-strong',
                        )}
                      >
                        {item.checked && <Check size={12} strokeWidth={3} />}
                      </span>
                    )}
                  </button>
                </div>
              )
            })}
            {footer && <div className="mt-1 border-t border-line px-2.5 pb-1 pt-2 text-xs leading-snug text-fg-subtle">{footer}</div>}
          </div>,
          overlayRoot,
        )}
    </>
  )
}
