import { cx } from '../../lib/cx.js'
import { useT } from '../../lib/i18n.js'

/**
 * Shown while a lazy route chunk downloads, so a slow connection does not look
 * like a blank, broken page. Colors come from the surrounding text color.
 */
export default function PageLoader({ fullScreen = false, className }) {
  const t = useT()
  return (
    <div
      role="status"
      className={cx(
        'flex flex-1 flex-col items-center justify-center gap-3 py-20 text-sm opacity-80',
        fullScreen && 'min-h-dvh',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="size-6 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
      />
      {t('Chargement…')}
    </div>
  )
}
