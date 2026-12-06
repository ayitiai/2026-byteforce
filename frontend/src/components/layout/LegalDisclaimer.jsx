import { AlertTriangle } from 'lucide-react'
import { cx } from '../../lib/cx.js'
import { useT } from '../../lib/i18n.js'

// The notice sits on navy public pages, on white cards, and in the themed shell:
// each surface needs its own colors to keep the text readable (4.5:1).
const TONES = {
  dark: 'border-amber-500/20 bg-amber-900/15 text-slate-300',
  light: 'border-amber-200 bg-amber-50 text-slate-700',
  themed: 'border-warning/30 bg-warning-soft text-fg',
}

export default function LegalDisclaimer({ tone = 'dark' }) {
  const t = useT()
  return (
    <aside role="note" className={cx('flex gap-3 rounded-xl border p-4 text-sm leading-6', TONES[tone])}>
      <AlertTriangle
        className={cx('mt-1 shrink-0', tone === 'themed' ? 'text-warning' : 'text-warn')}
        size={18}
        aria-hidden="true"
      />
      <p>
        {t('JuriPredict est un outil d’information et d’analyse juridique assisté par intelligence artificielle. Les résultats peuvent contenir des erreurs ou être incomplets. Ils ne constituent pas un avis juridique professionnel et ne remplacent pas les conseils d’un avocat ou la décision d’une juridiction compétente.')}
      </p>
    </aside>
  )
}
