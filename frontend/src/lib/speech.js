import { translateNow } from './i18n.js'
import { VOICE_TTS } from '../services/runtimeOptions.js'
import { synthesizeSpeech } from '../services/voice.js'
import { usePreferences } from '../stores/preferences.store.js'
import { toast } from '../stores/toast.store.js'
import { useUi } from '../stores/ui.store.js'

// Server voice (Haitian Creole) in progress: request and audio element.
let serverPlayback = null

function stopServerPlayback() {
  if (!serverPlayback) return
  serverPlayback.controller.abort()
  serverPlayback.audio?.pause()
  if (serverPlayback.url) URL.revokeObjectURL(serverPlayback.url)
  serverPlayback = null
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  stopServerPlayback()
  useUi.getState().setSpeakingMessageId(null)
}

function isCreole(message) {
  return message.language ? message.language === 'ht' : usePreferences.getState().responseLanguage === 'ht-HT'
}

function finish(messageId) {
  if (useUi.getState().speakingMessageId === messageId) useUi.getState().setSpeakingMessageId(null)
}

function speakWithBrowser(message) {
  if (!('speechSynthesis' in window)) {
    toast({
      tone: 'warning',
      title: translateNow('Lecture à voix haute indisponible'),
      description: translateNow('Ce navigateur ne prend pas en charge la synthèse vocale.'),
    })
    finish(message.id)
    return
  }
  const utterance = new SpeechSynthesisUtterance(message.content)
  utterance.lang = usePreferences.getState().responseLanguage
  utterance.onend = () => finish(message.id)
  utterance.onerror = () => finish(message.id)
  useUi.getState().setSpeakingMessageId(message.id)
  window.speechSynthesis.speak(utterance)
}

/** Creole answers use the server voice; any failure falls back to the browser voice. */
async function speakWithServer(message) {
  const controller = new AbortController()
  const playback = { controller, audio: null, url: null }
  serverPlayback = playback
  useUi.getState().setSpeakingMessageId(message.id)
  // The provider can take about a minute to start (measured 56-71 s cold).
  toast({
    tone: 'info',
    title: translateNow('Préparation de la voix créole…'),
    description: translateNow('La lecture peut mettre jusqu’à une minute à démarrer.'),
  })
  try {
    const blob = await synthesizeSpeech(message.content, { signal: controller.signal })
    if (serverPlayback !== playback) return // stopped or replaced while loading
    playback.url = URL.createObjectURL(blob)
    playback.audio = new Audio(playback.url)
    playback.audio.onended = () => {
      if (serverPlayback === playback) stopServerPlayback()
      finish(message.id)
    }
    await playback.audio.play()
  } catch (error) {
    if (serverPlayback !== playback || error?.kind === 'aborted') return
    stopServerPlayback()
    toast({
      tone: 'warning',
      title: translateNow('Voix créole indisponible'),
      description: translateNow('La réponse est lue avec la voix du navigateur.'),
    })
    speakWithBrowser(message)
  }
}

/** Reads a message aloud, or stops it if it is already being read. */
export function toggleReadAloud(message) {
  const { speakingMessageId } = useUi.getState()
  const sameMessage = speakingMessageId === message.id
  stopSpeaking()
  if (sameMessage) return
  if (VOICE_TTS === 'server' && isCreole(message)) {
    void speakWithServer(message)
    return
  }
  speakWithBrowser(message)
}
