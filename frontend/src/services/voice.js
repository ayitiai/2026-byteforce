import { VOICE_ENABLED } from './config.js'
import { apiRequest } from './http.js'

/** Voice conversations are on only when VITE_VOICE_ENABLED is 'true'. */
export function isVoiceConfigured() {
  return VOICE_ENABLED
}

/**
 * Asks the backend for a voice agent session. The backend owns the provider
 * credentials and returns only what the browser needs to connect
 * (see README-INTEGRATION.md, POST /api/v1/voice/session).
 */
export async function createVoiceSession({ conversationId, jurisdictions, language, engine, preferences, signal }) {
  try {
    const session = await apiRequest('/api/v1/voice/session', {
      method: 'POST',
      signal,
      timeout: 15_000,
      notFoundMessage: 'Le service de conversation vocale n’est pas configuré sur le serveur.',
      body: { conversation_id: conversationId, jurisdictions, language, engine, preferences },
    })
    if (!session?.provider) throw new Error('La session vocale retournée est incomplète.')
    return session
  } catch (error) {
    if (error.kind === 'aborted') throw new Error('Connexion annulée.')
    if (error.kind === 'timeout') throw new Error('Le service vocal n’a pas répondu à temps.')
    throw error
  }
}

/**
 * Speech for an answer: POST /api/v1/voice/speak returns a WAV Blob
 * synthesized server-side (Creole: Lambbi, French: OpenAI). The browser never
 * sees the provider keys.
 */
export async function synthesizeSpeech(text, { language = 'ht', signal } = {}) {
  return apiRequest('/api/v1/voice/speak', {
    method: 'POST',
    body: { text, language: language === 'fr' ? 'fr' : 'ht' },
    signal,
    timeout: 150_000, // backend waits up to 120 s for the provider
    responseType: 'blob',
    notFoundMessage: 'La voix du serveur n’est pas configurée.',
  })
}

/**
 * Sends recorded audio to POST /api/v1/voice/transcribe. Dictation: Creole goes
 * to Lambbi, French to local Whisper. `channel: 'conversation'` (voice
 * conversation) lets the server use OpenAI for French, Whisper as fallback.
 * Resolves to { text, language, duration_seconds, … }.
 */
export async function transcribeAudio(blob, { language = 'fr', channel = 'dictation', signal } = {}) {
  const lang = language === 'ht' ? 'ht' : 'fr'
  const query = channel === 'conversation' ? '&channel=conversation' : ''
  return apiRequest(`/api/v1/voice/transcribe?language=${lang}${query}`, {
    method: 'POST',
    body: blob,
    signal,
    timeout: 120_000,
    notFoundMessage: 'La transcription vocale n’est pas configurée sur le serveur.',
  })
}
