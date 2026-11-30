/**
 * Voice agent adapters, keyed by the `provider` returned by
 * POST /api/v1/voice/session. No provider is connected yet: register one here
 * (provider SDK or WebSocket transport) when the voice agent API is chosen.
 *
 * An adapter is `connect(session, handlers) => controller` where:
 *   session  — the backend response (provider, credentials/URL, audio formats…)
 *   handlers — {
 *     onStatus(status),       // 'listening' | 'thinking' | 'speaking'
 *     onTranscript({ role, text, final }), // role: 'user' | 'assistant'
 *     onCitations(citations), // same shape as chat citations, from the agent only
 *     onLevel({ input, output }), // 0..1, optional, drives the visualizer
 *     onError(message),
 *     onEnd(),                // remote side closed the session
 *   }
 *   controller — { setMuted(muted), end() }
 * The adapter owns microphone capture and audio playback.
 */
const adapters = new Map()

export function registerVoiceAdapter(provider, connect) {
  adapters.set(provider, connect)
}

export function unregisterVoiceAdapter(provider) {
  adapters.delete(provider)
}

export function getVoiceAdapter(provider) {
  return adapters.get(provider) ?? null
}
