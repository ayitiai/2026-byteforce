// The question being typed, kept for this tab only: reloading (an update, the
// phone closing the app in the background) must not lose it. Never used for an
// ephemeral conversation; erased when sent and on sign-out (lib/localData.js).
const PREFIX = 'juripredict.draft.'
const MAX_LENGTH = 8000

const keyFor = (conversationId) => `${PREFIX}${conversationId ?? 'new'}`

export function readDraft(conversationId) {
  try {
    return sessionStorage.getItem(keyFor(conversationId)) ?? ''
  } catch {
    return ''
  }
}

export function saveDraft(conversationId, text) {
  try {
    if (text?.trim()) sessionStorage.setItem(keyFor(conversationId), text.slice(0, MAX_LENGTH))
    else sessionStorage.removeItem(keyFor(conversationId))
  } catch {
    // Storage unavailable: the draft simply lasts as long as the page.
  }
}

export function clearDrafts() {
  try {
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach((key) => sessionStorage.removeItem(key))
  } catch {
    // Nothing kept.
  }
}
