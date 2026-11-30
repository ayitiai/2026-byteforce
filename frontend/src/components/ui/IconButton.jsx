import { cx } from '../../lib/cx.js'
import Tooltip from './Tooltip.jsx'

const SIZES = {
  sm: 'size-8 rounded-lg',
  md: 'size-9 rounded-xl',
  lg: 'size-10 rounded-xl',
}

/** Square icon-only button; `label` is both its accessible name and tooltip. */
export default function IconButton({
  label,
  shortcut,
  tooltip = true,
  tooltipPlacement = 'bottom',
  size = 'md',
  active = false,
  className,
  children,
  type = 'button',
  ...props
}) {
  return (
    <Tooltip label={label} shortcut={shortcut} placement={tooltipPlacement} disabled={!tooltip}>
      <button
        type={type}
        aria-label={label}
        className={cx(
          'inline-grid shrink-0 place-items-center text-fg-muted transition-colors duration-150 hover:bg-hover hover:text-fg disabled:pointer-events-none disabled:opacity-40',
          active && 'bg-hover text-fg',
          SIZES[size],
          className,
        )}
        {...props}
      >
        {children}
      </button>
    </Tooltip>
  )
}
