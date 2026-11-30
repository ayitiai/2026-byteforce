import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { usePreferences } from '../stores/preferences.store.js'

// The Haitian Creole dictionary is a large, self-contained module. It is loaded
// only when the interface is switched to Creole, so French users never download
// it and it stays out of the initial bundle.
let dictionary = null
let pending = null
const listeners = new Set()
export const INTERFACE_LANGUAGES = ['fr', 'ht']

export function normalizeInterfaceLanguage(language) {
  return INTERFACE_LANGUAGES.includes(language) ? language : 'fr'
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  return dictionary
}

/** Loads the Creole dictionary once; safe to call repeatedly. */
export function loadHt() {
  if (dictionary) return Promise.resolve(dictionary)
  pending ??= import('./i18n.ht.js')
    .then(({ HT }) => {
      dictionary = HT
      listeners.forEach((listener) => listener())
      return dictionary
    })
    .catch((error) => {
      // A failed chunk load must be retryable, not a permanently rejected promise.
      pending = null
      throw error
    })
  return pending
}

function translateFrom(source, text, language, values = {}) {
  if (typeof text !== 'string') return text
  let translated = language === 'ht' ? (source?.[text] ?? text) : text
  for (const [key, value] of Object.entries(values)) {
    translated = translated.replaceAll(`{${key}}`, String(value))
  }
  return translated
}

export function translate(text, language = 'fr', values = {}) {
  return translateFrom(dictionary, text, normalizeInterfaceLanguage(language), values)
}

/** Translation for non-React modules (toasts, services) using the saved preference. */
export function translateNow(text, values = {}) {
  return translate(text, normalizeInterfaceLanguage(usePreferences.getState().interfaceLanguage), values)
}

export function useT() {
  const storedLanguage = usePreferences((state) => state.interfaceLanguage)
  const setPreference = usePreferences((state) => state.setPreference)
  const language = normalizeInterfaceLanguage(storedLanguage)
  // Re-renders every consumer once the Creole chunk has finished loading. The
  // returned dictionary makes the callback identity change with the load.
  const loaded = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)

  useEffect(() => {
    if (storedLanguage !== language) setPreference('interfaceLanguage', language)
    if (language !== 'ht' || dictionary) return undefined
    let active = true
    loadHt().catch(() => {
      // A failed lazy chunk must not leave the selector claiming Creole while
      // the UI silently renders French fallback strings.
      if (active && usePreferences.getState().interfaceLanguage === 'ht') {
        usePreferences.getState().setPreference('interfaceLanguage', 'fr')
      }
    })
    return () => { active = false }
  }, [language, setPreference, storedLanguage])

  return useCallback((text, values) => translateFrom(loaded, text, language, values), [language, loaded])
}

/**
 * Translates an API error message (services/http.js) whose base sentence is
 * followed by " (erreur 503)" and, for 4xx errors, the server's own detail.
 */
export function translateError(t, message) {
  const match = typeof message === 'string' && message.match(/^(.*?) \(erreur (\d{3})\)(.*)$/s)
  if (!match) return t(message)
  const [, base, status, detail] = match
  return `${t(base)} (${t('erreur')} ${status})${detail}`
}
