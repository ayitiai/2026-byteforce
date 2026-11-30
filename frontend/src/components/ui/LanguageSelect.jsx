import { Languages } from 'lucide-react'
import { usePreferences } from '../../stores/preferences.store.js'
import { normalizeInterfaceLanguage, useT } from '../../lib/i18n.js'

export default function LanguageSelect({ compact = false }) {
  const language = normalizeInterfaceLanguage(usePreferences((state) => state.interfaceLanguage))
  const setPreference = usePreferences((state) => state.setPreference)
  const t = useT()

  return (
    <label className="inline-flex items-center gap-1.5">
      <Languages size={16} aria-hidden="true" />
      {!compact && <span className="sr-only">{t('Langue de l’interface')}</span>}
      <select
        aria-label={t('Langue de l’interface')}
        title={t('Langue de l’interface')}
        value={language}
        onChange={(event) => setPreference('interfaceLanguage', event.target.value)}
        className="max-w-32 rounded-lg border border-current/20 bg-transparent px-2 py-1.5 text-xs text-inherit"
      >
        <option value="fr">Français</option>
        <option value="ht">Kreyòl ayisyen</option>
      </select>
    </label>
  )
}
