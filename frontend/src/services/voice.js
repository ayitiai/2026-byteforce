import { VOICE_ENABLED } from './config.js'
import { apiRequest } from './http.js'

/** Voice conversations are off until a voice agent is connected server-side. */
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
 * Haitian Creole speech for an answer: POST /api/v1/voice/speak returns a WAV
 * Blob synthesized server-side (Lambbi). The browser never sees the provider key.
 */
export async function synthesizeSpeech(text, { signal } = {}) {
  return apiRequest('/api/v1/voice/speak', {
    method: 'POST',
    body: { text, language: 'ht' },
    signal,
    timeout: 150_000, // backend waits up to 120 s for the provider
    responseType: 'blob',
    notFoundMessage: 'La voix créole n’est pas configurée sur le serveur.',
  })
}

/**
 * Sends recorded audio to POST /api/v1/voice/transcribe (local Whisper on the
 * server, demo mode). Resolves to { text, language, duration_seconds, … }.
 */
export async function transcribeAudio(blob, { language = 'fr', signal } = {}) {
  const lang = language === 'ht' ? 'ht' : 'fr'
  return apiRequest(`/api/v1/voice/transcribe?language=${lang}`, {
    method: 'POST',
    body: blob,
    signal,
    timeout: 120_000,
    notFoundMessage: 'La transcription vocale n’est pas configurée sur le serveur.',
  })
}
