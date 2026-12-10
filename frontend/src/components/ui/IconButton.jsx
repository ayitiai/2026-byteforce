import { cx } from '../../lib/cx.js'
import Tooltip from './Tooltip.jsx'

// Touch screens get 44px targets (platform guidelines), whatever the visual size.
const SIZES = {
  sm: 'size-8 pointer-coarse:size-11',
  md: 'size-9 pointer-coarse:size-11',
  lg: 'size-10 pointer-coarse:size-11',
  xl: 'size-14',
}

// Color sets are exclusive, so callers never need `!important` overrides.
const TONES = {
  default: 'text-fg-muted hover:bg-hover hover:text-fg',
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  secondary: 'bg-secondary text-canvas hover:opacity-85',
  inverse: 'bg-fg text-canvas hover:opacity-85',
  danger: 'bg-danger-soft text-danger hover:opacity-85',
  muted: 'bg-hover text-fg-subtle',
}

/** Icon-only button, square or `round`; `label` is both its accessible name and tooltip. */
export default function IconButton({
  label,
  shortcut,
  tooltip = true,
  tooltipPlacement = 'bottom',
  size = 'md',
  tone = 'default',
  active = false,
  round = false,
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
          'inline-grid shrink-0 place-items-center transition-colors duration-150 disabled:pointer-events-none disabled:opacity-40',
          TONES[tone] ?? TONES.default,
          active && tone === 'default' && 'bg-hover text-fg',
          SIZES[size],
          round ? 'rounded-full' : size === 'sm' ? 'rounded-lg' : 'rounded-xl',
          className,
        )}
        {...props}
      >
        {children}
      </button>
    </Tooltip>
  )
}
