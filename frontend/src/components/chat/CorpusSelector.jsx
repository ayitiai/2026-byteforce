import { ChevronDown, Library } from 'lucide-react'
import { useEffect } from 'react'
import {
  corpusStatusLabel,
  DEFAULT_CORPUS_SELECTION,
  isCorpusAvailable,
  sanitizeCorpusSelection,
  selectionLabel,
  toggleCorpus,
} from '../../lib/corpora.js'
import { useT } from '../../lib/i18n.js'
import { useCorpora } from '../../stores/corpora.store.js'
import { usePreferences } from '../../stores/preferences.store.js'
import Menu from '../ui/Menu.jsx'

/**
 * Search scope of Pro answers: every text (global search) or one or several
 * corpora. Only corpora confirmed by the discovery endpoint or declared in the
 * deployment configuration can be checked. Hidden in Standard mode, which
 * searches no document.
 */
export default function CorpusSelector() {
  const t = useT()
  const engine = usePreferences((state) => state.engine)
  const stored = usePreferences((state) => state.corpusSelection)
  const setPreference = usePreferences((state) => state.setPreference)
  const corpora = useCorpora((state) => state.corpora)
  const globalAvailable = useCorpora((state) => state.globalAvailable)
  const load = useCorpora((state) => state.load)

  useEffect(() => {
    load()
  }, [load])

  if (engine === 'pretrained') return null
  const selection = sanitizeCorpusSelection(stored, corpora)
  const global = selection.mode !== 'targeted'
  const select = (next) => setPreference('corpusSelection', next)

  const items = [
    {
      id: 'corpus-global',
      label: t('Tous les textes'),
      description: globalAvailable ? undefined : t('Indisponible'),
      checked: global,
      disabled: !globalAvailable,
      onSelect: () => select(DEFAULT_CORPUS_SELECTION),
    },
    ...corpora.map((corpus, index) => {
      const available = isCorpusAvailable(corpus)
      return {
        id: `corpus-${corpus.id}`,
        type: 'checkbox',
        keepOpen: true,
        label: t(corpus.label),
        description: available ? undefined : t(corpusStatusLabel(corpus.status)),
        checked: !global && selection.corpora.includes(corpus.id),
        disabled: !available,
        separatorBefore: index === 0,
        onSelect: () => select(toggleCorpus(selection, corpus.id)),
      }
    }),
  ]

  return (
    <Menu
      label={t('Textes à consulter')}
      placement="top-start"
      className="w-60"
      items={items}
      trigger={(triggerProps) => (
        <button
          type="button"
          {...triggerProps}
          aria-label={`${t('Textes à consulter')} : ${selectionLabel(selection, corpora, t)}`}
          className="flex h-9 min-w-0 items-center gap-1.5 rounded-full px-2.5 pointer-coarse:h-11 text-sm text-fg-muted hover:bg-hover hover:text-fg aria-expanded:bg-hover"
        >
          <Library size={16} aria-hidden="true" className="shrink-0" />
          <span className="max-w-40 truncate">{selectionLabel(selection, corpora, t)}</span>
          <ChevronDown size={14} aria-hidden="true" className="shrink-0" />
        </button>
      )}
    />
  )
}
