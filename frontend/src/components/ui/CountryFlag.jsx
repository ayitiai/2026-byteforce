import { CA, FR, HT, US } from 'country-flag-icons/react/3x2'
import { Globe2 } from 'lucide-react'
import { cx } from '../../lib/cx.js'

// SVG flags: emoji flags are not rendered on Windows (they show as "HT", "CA"…).
const FLAGS = { HT, US, CA, FR }

/** Decorative flag for a country code; the international scope shows a globe. */
export default function CountryFlag({ code, className }) {
  const Flag = FLAGS[code]
  if (!Flag) {
    return <Globe2 aria-hidden="true" focusable="false" className={cx('h-3.5 w-5 shrink-0', className)} />
  }
  return (
    <Flag
      aria-hidden="true"
      focusable="false"
      className={cx('h-3.5 w-auto shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgba(15,27,45,0.12)]', className)}
    />
  )
}
