import { ChevronDown } from 'lucide-react'
import {
  ANSWER_LANGUAGES,
  answerLanguage,
  engineById,
  ENGINES,
  isEngineAvailable,
} from '../../lib/engines.js'
import { useT } from '../../lib/i18n.js'
import { usePreferences } from '../../stores/preferences.store.js'
import Menu from '../ui/Menu.jsx'

/**
 * Header selector for the answer language (which picks the French or Kreyòl
 * RAG) and the engine (RAG with sources, or pre-trained model without retrieval).
 */
export default function EngineSelector() {
  const t = useT()
  const engine = usePreferences((state) => state.engine)
  const responseLanguage = usePreferences((state) => state.responseLanguage)
  const setPreference = usePreferences((state) => state.setPreference)
  const language = answerLanguage(responseLanguage)

  const items = [
    ...ANSWER_LANGUAGES.map(({ code, locale, label }) => {
      const available = isEngineAvailable(engine, code)
      return {
        id: `language-${code}`,
        label: t(label),
        description: available ? undefined : t('Bientôt disponible'),
        checked: code === language.code,
        disabled: !available,
        onSelect: () => setPreference('responseLanguage', locale),
      }
    }),
    ...ENGINES.map(({ id, label }, index) => {
      const available = isEngineAvailable(id, language.code)
      return {
        id: `engine-${id}`,
        label: t(label),
        description: available ? undefined : t('Bientôt disponible'),
        checked: id === engine,
        disabled: !available,
        separatorBefore: index === 0,
        onSelect: () => setPreference('engine', id),
      }
    }),
  ]

  return (
    <Menu
      label={t('Langue et mode de réponse')}
      className="w-52"
      items={items}
      trigger={(triggerProps) => (
        <button
          type="button"
          {...triggerProps}
          className="flex h-9 min-w-0 items-center gap-1.5 rounded-xl px-2.5 pointer-coarse:h-11 text-base font-semibold text-fg hover:bg-hover aria-expanded:bg-hover"
        >
          <span className="truncate">
            JuriPredict <span className="font-normal text-fg-muted">{t(engineById(engine).label)}</span>
          </span>
          <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-fg-muted" />
        </button>
      )}
    />
  )
}
