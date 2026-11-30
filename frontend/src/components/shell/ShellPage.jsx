import AppHeader from './AppHeader.jsx'
import { useT } from '../../lib/i18n.js'

/**
 * Hosts a page inside the application shell with a title header.
 * `legacy` pages still use fixed light Tailwind colors, so they render in a
 * light-themed area until they are migrated to the design tokens.
 */
export default function ShellPage({ title, legacy = false, children }) {
  const t = useT()
  return (
    <>
      <AppHeader title={t(title)} />
      <div
        data-theme={legacy ? 'light' : undefined}
        // relative: positioned descendants (sr-only text, icons) must stay inside the
        // scroll area; otherwise they extend the document and the window scrolls.
        className={legacy ? 'relative min-h-0 flex-1 overflow-y-auto bg-slate-50 text-slate-800' : 'relative min-h-0 flex-1 overflow-y-auto'}
      >
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</div>
      </div>
    </>
  )
}
