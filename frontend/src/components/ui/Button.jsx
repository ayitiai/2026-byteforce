import { cx } from '../../lib/cx.js'

const VARIANTS = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  secondary: 'border border-line bg-surface text-fg hover:bg-hover',
  ghost: 'text-fg hover:bg-hover',
  danger: 'bg-danger text-on-primary hover:opacity-90',
}

const SIZES = {
  // Touch screens get larger targets (44 px for md), as IconButton does.
  sm: 'h-8 gap-1.5 px-3 text-sm pointer-coarse:h-10',
  md: 'h-10 gap-2 px-4 text-sm pointer-coarse:h-11',
}

export default function Button({
  variant = 'secondary',
  size = 'md',
  round = false,
  className,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex shrink-0 items-center justify-center font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        round ? 'rounded-full' : size === 'sm' ? 'rounded-lg' : 'rounded-xl',
        className,
      )}
      {...props}
    />
  )
}
