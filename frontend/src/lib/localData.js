import { clearPendingProfile } from '../services/auth.js'
import { CONVERSATIONS_KEY, useConversations } from '../stores/conversations.store.js'
import { useLibrary } from '../stores/library.store.js'
import { PREFERENCE_DEFAULTS, usePreferences } from '../stores/preferences.store.js'

// Everything JuriPredict keeps on this device. Conversations and the library
// contain legal questions and documents, so they are personal data.
export const LOCAL_KEYS = {
  conversations: CONVERSATIONS_KEY,
  library: 'juripredict.library.v1',
  preferences: 'juripredict.preferences.v1',
  legacySettings: 'juripredict.settings.v1',
}

function removeKey(key) {
  try {
    localStorage.removeItem(key)
  } catch (error) {
    // Storage can be unavailable (private mode, quota). The in-memory stores are
    // still cleared, so the UI never keeps showing data the user asked to erase.
    console.error(`Impossible de supprimer ${key} du stockage local.`, error)
  }
}

/**
 * Removes conversations, the saved library and a pending sign-up profile.
 * Called on sign-out and by the "delete all local data" action.
 */
export function purgePersonalData() {
  useConversations.getState().clearConversations()
  useLibrary.getState().clearItems()
  clearPendingProfile()
  // clearConversations() skips persistence when a corrupted history was detected;
  // removing the keys here guarantees the data is gone in every case.
  removeKey(LOCAL_KEYS.conversations)
  removeKey(LOCAL_KEYS.library)
}

/** Resets display, language and answer preferences to their defaults. */
export function resetPreferences() {
  usePreferences.setState({ ...PREFERENCE_DEFAULTS })
  removeKey(LOCAL_KEYS.legacySettings)
}

/**
 * Erases every trace of the session on this device. Nothing is deleted from the
 * account or the server: the data is not synchronized yet.
 */
export function clearAllLocalData() {
  purgePersonalData()
  resetPreferences()
  removeKey(LOCAL_KEYS.preferences)
}
