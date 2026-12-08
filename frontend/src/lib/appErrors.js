/**
 * Classifies errors caught by RouteErrorBoundary so the message can say what
 * actually happened, without exposing technical details or user content.
 */

// Messages browsers use when a dynamic import (a lazy route chunk) cannot load:
// Chrome/Edge, Firefox, Safari, and the HTML-instead-of-JS case after a deploy.
const CHUNK_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /loading (css )?chunk [\w-]+ failed/i,
  /unable to preload css/i,
  /expected a javascript.*module script/i,
]

export function isChunkLoadError(error) {
  if (!error) return false
  if (error.name === 'ChunkLoadError') return true
  const message = String(error.message ?? error)
  return CHUNK_PATTERNS.some((pattern) => pattern.test(message))
}

/** 'offline' | 'outdated' | 'unexpected' — what the error screen should explain. */
export function describeAppError(error, online = typeof navigator === 'undefined' || navigator.onLine !== false) {
  if (isChunkLoadError(error)) return online ? 'outdated' : 'offline'
  return 'unexpected'
}
