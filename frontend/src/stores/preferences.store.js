import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { DEFAULT_CORPUS_SELECTION } from '../lib/corpora.js'
import { answerLocale } from '../lib/engines.js'

const LEGACY_SETTINGS_KEY = 'juripredict.settings.v1'

export const PREFERENCE_DEFAULTS = {
  theme: 'system',
  fontScale: 'md',
  sidebarCollapsed: false,
  interfaceLanguage: 'fr',
  // Answer language: also selects the RAG (French or Haitian Creole).
  responseLanguage: 'fr-FR',
  style: 'accessible',
  audience: 'general',
  history: true,
  // 'rag' (retrieval over the Haitian corpus) or 'pretrained' (model only).
  engine: 'rag',
  // Applies style and audience to ephemeral conversations too.
  ephemeralPersonalization: true,
  jurisdictions: ['HT'],
  // Search scope of Pro answers: every corpus, or the corpora the user picked.
  corpusSelection: DEFAULT_CORPUS_SELECTION,
}

// Settings saved by the previous assistant page, so existing users keep them.
function readLegacySettings() {
  try {
    const legacy = JSON.parse(localStorage.getItem(LEGACY_SETTINGS_KEY))
    if (!legacy || typeof legacy !== 'object' || Array.isArray(legacy)) return {}
    const migrated = {}
    for (const key of ['theme', 'responseLanguage', 'style', 'audience', 'history']) {
      if (legacy[key] !== undefined) migrated[key] = legacy[key]
    }
    if (migrated.responseLanguage) migrated.responseLanguage = answerLocale(migrated.responseLanguage)
    return migrated
  } catch {
    return {}
  }
}

export const usePreferences = create(
  persist(
    (set) => ({
      ...PREFERENCE_DEFAULTS,
      ...readLegacySettings(),
      setPreference: (key, value) => set({ [key]: value }),
    }),
    {
      name: 'juripredict.preferences.v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ setPreference: _setPreference, ...preferences }) => preferences,
      // v0 → v1: interface "profiles" replaced by the answer engine; English answers
      // are no longer offered (only French and Kreyòl RAGs exist).
      migrate: (persisted) => {
        const { profileId: _profileId, ...rest } = persisted ?? {}
        return {
          ...rest,
          engine: rest.engine ?? PREFERENCE_DEFAULTS.engine,
          responseLanguage: answerLocale(rest.responseLanguage),
        }
      },
    },
  ),
)
