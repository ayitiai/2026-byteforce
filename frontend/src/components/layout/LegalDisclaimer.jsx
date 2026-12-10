import { AlertTriangle } from 'lucide-react'
import { useT } from '../../lib/i18n.js'

export default function LegalDisclaimer() {
  const t = useT()
  return (
    <aside role="note" className="flex gap-3 rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm leading-6 text-fg">
      <AlertTriangle
        className="mt-1 shrink-0 text-warning"
        size={18}
        aria-hidden="true"
      />
      <p>
        {t('JuriPredict est un outil d’information et d’analyse juridique assisté par intelligence artificielle. Les résultats peuvent contenir des erreurs ou être incomplets. Ils ne constituent pas un avis juridique professionnel et ne remplacent pas les conseils d’un avocat ou la décision d’une juridiction compétente.')}
      </p>
    </aside>
  )
}
