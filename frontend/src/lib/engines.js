import { AVAILABLE_ENGINES } from '../services/config.js'

// Haitian corpus indexed by both RAGs.
/** Texts indexed for the assistant; the other codes are only consultable in Ressources. */
export const CORPUS = ['Constitution', 'Code pénal']

/** Answer languages; each one has its own RAG. `locale` is stored in preferences. */
export const ANSWER_LANGUAGES = [
  { code: 'fr', locale: 'fr-FR', label: 'Français' },
  { code: 'ht', locale: 'ht-HT', label: 'Kreyòl ayisyen' },
]

// `id` is the backend value; `label` is the commercial name shown to users, who
// never see the technical terms (RAG, pre-trained).
export const ENGINES = [
  { id: 'pretrained', label: 'Standard' },
  { id: 'rag', label: 'Pro' },
]

export const DEFAULT_LOCALE = 'fr-FR'

/** Maps any stored locale to a supported one ('en-US' from older versions → French). */
export function answerLocale(locale) {
  return ANSWER_LANGUAGES.some((language) => language.locale === locale) ? locale : DEFAULT_LOCALE
}

export function answerLanguage(locale) {
  return ANSWER_LANGUAGES.find((language) => language.locale === answerLocale(locale))
}

export function isEngineAvailable(engine, languageCode) {
  return engine === 'pretrained'
    ? AVAILABLE_ENGINES.includes('pretrained')
    : AVAILABLE_ENGINES.includes(`rag-${languageCode}`)
}

export function engineById(id) {
  return ENGINES.find((engine) => engine.id === id) ?? ENGINES.find((engine) => engine.id === 'rag')
}

/** "Pro · Français", "Standard · Kreyòl ayisyen"… */
export function engineSummary(engineId, languageCode) {
  const language = ANSWER_LANGUAGES.find(({ code }) => code === languageCode)
  return [engineById(engineId).label, language?.label].filter(Boolean).join(' · ')
}
