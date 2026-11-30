import { translateNow } from './i18n.js'
import { usePreferences } from '../stores/preferences.store.js'
import { toast } from '../stores/toast.store.js'
import { useUi } from '../stores/ui.store.js'

export function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  useUi.getState().setSpeakingMessageId(null)
}

/** Reads a message with the browser speech engine, or stops it if already reading. */
export function toggleReadAloud(message) {
  if (!('speechSynthesis' in window)) {
    toast({
      tone: 'warning',
      title: translateNow('Lecture à voix haute indisponible'),
      description: translateNow('Ce navigateur ne prend pas en charge la synthèse vocale.'),
    })
    return
  }
  const { speakingMessageId, setSpeakingMessageId } = useUi.getState()
  window.speechSynthesis.cancel()
  if (speakingMessageId === message.id) {
    setSpeakingMessageId(null)
    return
  }
  const utterance = new SpeechSynthesisUtterance(message.content)
  utterance.lang = usePreferences.getState().responseLanguage
  const finish = () => {
    if (useUi.getState().speakingMessageId === message.id) setSpeakingMessageId(null)
  }
  utterance.onend = finish
  utterance.onerror = finish
  setSpeakingMessageId(message.id)
  window.speechSynthesis.speak(utterance)
}
