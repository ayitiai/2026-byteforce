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
