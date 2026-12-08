// A guest's question, kept for this tab only while they sign in (also across
// the Google redirect), then put back in the composer. Never sent by itself.
const KEY = 'juripredict.pendingQuestion'

export function keepPendingQuestion(text) {
  const question = String(text ?? '').trim()
  if (!question) return
  try {
    sessionStorage.setItem(KEY, question.slice(0, 4000))
  } catch {
    // Storage unavailable (private mode): the question is simply not kept.
  }
}

export function readPendingQuestion() {
  try {
    return sessionStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function clearPendingQuestion() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Nothing to clear.
  }
}
