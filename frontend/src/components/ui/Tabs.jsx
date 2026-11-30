import { useId, useRef } from 'react'
import { cx } from '../../lib/cx.js'

/**
 * Tabs with roving focus. tabs: [{ id, label, icon? }]
 * orientation 'vertical' becomes a horizontal scroller on small screens.
 */
export default function Tabs({ tabs, value, onChange, label, orientation = 'horizontal', children }) {
  const baseId = useId()
  const listRef = useRef(null)
  const vertical = orientation === 'vertical'

  function handleKeyDown(event) {
    const keys = vertical ? ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] : ['ArrowLeft', 'ArrowRight']
    if (![...keys, 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const index = tabs.findIndex((tab) => tab.id === value)
    const step = event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 1
    const next =
      event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + step + tabs.length) % tabs.length
    onChange(tabs[next].id)
    listRef.current?.querySelectorAll('[role="tab"]')[next]?.focus()
  }

  return (
    <div className={cx('flex min-h-0 flex-1 flex-col', vertical && 'sm:flex-row')}>
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        aria-orientation={vertical ? 'vertical' : 'horizontal'}
        onKeyDown={handleKeyDown}
        className={cx(
          'flex shrink-0 gap-1 overflow-x-auto',
          vertical && 'border-b border-line pb-3 sm:w-48 sm:flex-col sm:border-b-0 sm:border-r sm:pb-0 sm:pr-3',
        )}
      >
        {tabs.map(({ id, label: tabLabel, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`${baseId}-${id}-tab`}
            aria-selected={value === id}
            aria-controls={`${baseId}-${id}-panel`}
            tabIndex={value === id ? 0 : -1}
            onClick={() => onChange(id)}
            className={cx(
              'flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors',
              value === id ? 'bg-hover font-medium text-fg' : 'text-fg-muted hover:bg-hover hover:text-fg',
            )}
          >
            {Icon && <Icon size={16} aria-hidden="true" />}
            {tabLabel}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${baseId}-${value}-panel`}
        aria-labelledby={`${baseId}-${value}-tab`}
        tabIndex={0}
        className={cx('min-h-0 flex-1 overflow-y-auto pt-4 outline-none', vertical && 'sm:pl-5 sm:pt-0')}
      >
        {children}
      </div>
    </div>
  )
}
